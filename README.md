# APK Shield

A static web UI that encrypts APK files entirely in the browser using AES-256-GCM.

## Features

- Unique 256-bit key generated for every encryption
- Browser-only processing with the Web Crypto API
- Downloadable `.encrypted` package and separate key file
- GitHub Pages deployment workflow

## Important limitation

This encrypts the complete APK file and produces a non-installable `.encrypted` file. It does not create an installable protected APK or preserve Android signature validity. Keep the generated key separate and secure; it cannot be recovered.

## Local development

Open `index.html` directly or serve the folder:

```bash
python3 -m http.server 8080
```
