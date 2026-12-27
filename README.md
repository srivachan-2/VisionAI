# VisionAI 2.4

Static object detection for images and camera snapshots. All inference runs in your browser. There is no Python process, API key, account, telemetry, or backend service. The static host receives requests for web assets and model files, never the selected photo or camera frame from this app.

## Publish the finished site

Use the included **site** directory as the web root on an HTTPS static host. Its index.html must be at the root of the domain. Upload all files together including assets, NOTICE.txt, the ONNX file and all eight BIN files. Do not open index.html directly through file://. A model response must be the original binary, not an HTML fallback. Serve .wasm as application/wasm. Keep the model files cacheable, and purge old caches when replacing them.

For a Git-based static deployment with Vercel use the project root, the Other preset, no install or build step and output directory site. For a fresh source build use Node 22.12+ or 24, npm ci, npm run build and output directory dist. Include the site directory in the repository because it supplies the verified model assets. No environment variables required. Check host size and bandwidth limits before launch.

## Windows preview

Extract the full ZIP. Open PowerShell in the directory containing package.json. Run:

```powershell
npm ci
npm run dev
```

Open the printed localhost address. For the prebuilt version with Node installed, run `npx --yes serve site -l 4173` and visit http://localhost:4173. The local file server only serves static content.

## Pick a mode

* Fast uses YOLOX-Nano (416 pixels, 80 COCO categories). On camera it processes one sample at a time and keeps the preview moving. Boxes can trail motion. WebGPU is attempted where available with WebAssembly fallback.
* Everyday combines Fast with quantized OWLv2 (960 pixels, WebAssembly). It checks for watches, glasses, ceiling and electric fans, laptops, bottles, books, pens, pencils, earphones, headphones, ID cards and lanyards. It needs no typed prompts. Select Everyday, then Run detection for a photo or Scan current frame for a snapshot. The camera preview stays live. The snapshot panel shows the analyzed frame. Use Cancel to stop a heavy scan.
* Fast loads approximately 26 MB of runtime and weights before compression. Everyday loads an additional 163 MB on demand. This may take minutes on slower hardware, can use substantial memory, and can fail on constrained browsers. Use Fast on limited devices. No automatic cloud fallback.
* Confidence is a model score. A higher threshold hides weak matches. For thin or partially hidden objects move closer, fill the frame and use even lighting. Similar objects may be confused. Scores from the two models are not calibrated against each other. The lists describe targets, not guaranteed accuracy.

## Development

Run npm test for the unit tests. npm run build verifies SHA-256 for both models and builds dist. The prebuild and predev steps copy model assets from site into public if missing. Keep site when cleaning the repository. To refresh the prebuilt release after a build, copy dist contents to site. The pinned model sources and third-party notices are in site/NOTICE.txt.
