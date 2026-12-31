const fileInput = document.getElementById("fileInput");
const dropzone = document.getElementById("dropzone");
const fileTitle = document.getElementById("fileTitle");
const fileMeta = document.getElementById("fileMeta");
const progressWrap = document.getElementById("progressWrap");
const progressLabel = document.getElementById("progressLabel");
const progressValue = document.getElementById("progressValue");
const progressBar = document.getElementById("progressBar");
const result = document.getElementById("result");
const resultMeta = document.getElementById("resultMeta");
const errorMessage = document.getElementById("errorMessage");
const downloadKey = document.getElementById("downloadKey");
const downloadEncrypted = document.getElementById("downloadEncrypted");

let encryptedBlob = null;
let keyBlob = null;
let sourceName = "";

const encoder = new TextEncoder();

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function setProgress(percent, label) {
  progressValue.textContent = `${percent}%`;
  progressBar.style.width = `${percent}%`;
  if (label) progressLabel.textContent = label;
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function encryptFile(file) {
  if (!file.name.toLowerCase().endsWith(".apk")) {
    errorMessage.textContent = "Please select an APK file.";
    errorMessage.hidden = false;
    return;
  }

  errorMessage.hidden = true;
  sourceName = file.name;
  result.style.display = "none";
  progressWrap.style.display = "block";
  fileTitle.textContent = file.name;
  fileMeta.textContent = `${formatBytes(file.size)} · Encrypting locally`;
  setProgress(8, "Generating a unique AES-256 key...");
  await new Promise((resolve) => setTimeout(resolve, 80));

  try {
    const key = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
    const rawKey = await crypto.subtle.exportKey("raw", key);
    const iv = crypto.getRandomValues(new Uint8Array(12));

    setProgress(28, "Reading APK bytes...");
    const plaintext = await file.arrayBuffer();

    setProgress(52, "Encrypting with AES-256-GCM...");
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      plaintext
    );

    setProgress(82, "Creating protected package...");
    const header = encoder.encode(JSON.stringify({
      format: "APK-SHIELD",
      version: 1,
      algorithm: "AES-256-GCM",
      iv: bytesToBase64(iv),
      originalName: file.name,
      originalSize: file.size,
      createdAt: new Date().toISOString()
    }));

    const envelope = new Uint8Array(12 + header.length + ciphertext.byteLength);
    envelope.set(encoder.encode("APKSHIELD!"), 0);
    new DataView(envelope.buffer).setUint16(10, header.length, true);
    envelope.set(header, 12);
    envelope.set(new Uint8Array(ciphertext), 12 + header.length);
    encryptedBlob = new Blob([envelope], { type: "application/octet-stream" });

    const keyRecord = JSON.stringify({
      format: "APK-SHIELD-KEY",
      algorithm: "AES-256-GCM",
      originalName: file.name,
      keyBase64: bytesToBase64(new Uint8Array(rawKey)),
      ivBase64: bytesToBase64(iv),
      warning: "Keep this key secret. It cannot be recovered."
    }, null, 2);
    keyBlob = new Blob([keyRecord], { type: "application/json" });

    setProgress(100, "Encryption complete");
    await new Promise((resolve) => setTimeout(resolve, 180));
    progressWrap.style.display = "none";
    result.style.display = "grid";
    resultMeta.textContent = `${formatBytes(file.size)} → ${formatBytes(encryptedBlob.size)} · AES-256-GCM`;
  } catch (error) {
    progressWrap.style.display = "none";
    errorMessage.textContent = `Encryption failed: ${error.message}`;
    errorMessage.hidden = false;
  }
}

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("dragging");
});

dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragging"));

dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("dragging");
  const file = event.dataTransfer.files[0];
  if (file) encryptFile(file);
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  if (file) encryptFile(file);
});

downloadKey.addEventListener("click", () => {
  if (keyBlob) saveBlob(keyBlob, `${sourceName}.key.json`);
});

downloadEncrypted.addEventListener("click", () => {
  if (encryptedBlob) saveBlob(encryptedBlob, `${sourceName}.encrypted`);
});
