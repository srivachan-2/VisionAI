# VisionAI — Object Detection Studio

## Preview

![VisionAI Object Detection Demo](docs/demo.webp)

**Browser-based AI object detection with real-time camera support and extended everyday object recognition.**

![Version](https://img.shields.io/badge/Version-2.4-blue)
![React](https://img.shields.io/badge/React-TypeScript-61DAFB)
![ONNX](https://img.shields.io/badge/AI-ONNX_Runtime-purple)
![Privacy](https://img.shields.io/badge/Privacy-On_Device-green)
![Deployment](https://img.shields.io/badge/Deployment-GitHub_Pages-black)

## Live Demo

**[Launch VisionAI](https://srivachan-2.github.io/VisionAI/)**

No installation, registration or API keys required.

## Preview

![VisionAI Object Detection Demo](docs/demo.webp)

*Example detection: 15 objects across 14 categories, processed entirely on-device.*

## Overview

VisionAI is a modern, privacy-focused object detection application that runs AI inference directly inside the browser.

Originally developed as a college machine learning project, VisionAI has evolved into a standalone web application with modern computer vision models, real-time detection and extended everyday object recognition.

## Features

- Real-time webcam object detection
- Image upload and analysis
- 80 standard object categories
- Extended everyday object recognition
- Adjustable confidence threshold
- Category-based filtering
- Color-coded bounding boxes
- Object counts and inference statistics
- Annotated image and JSON exports
- Responsive dark-themed interface
- On-device processing
- No backend or API keys

## Detection Modes

| Feature | Fast Mode | Everyday Mode |
|---|---|---|
| Model | YOLOX-Nano | YOLOX + OWLv2 |
| Standard objects | Supported | Supported |
| Everyday accessories | Limited | Extended |
| Live camera | Continuous | Snapshot-based |
| Processing | Lightweight | Computationally intensive |
| Privacy | On-device | On-device |

Everyday mode targets additional objects such as wristwatches, spectacles, fans, headphones, earphones, pens and personal accessories.

## Technology Stack

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Application development |
| Vite | Build tooling |
| Tailwind CSS | Styling |
| YOLOX | Standard object detection |
| OWLv2 | Extended object recognition |
| ONNX Runtime Web | Browser-based AI inference |
| Web Workers | Background processing |
| WebGPU / WebAssembly | Inference execution |
| GitHub Actions | Automated deployment |
| GitHub Pages | Static hosting |

## Architecture

```text
Image Upload / Live Camera
           |
           v
    React Interface
           |
           v
      Web Worker
           |
           v
    ONNX Runtime Web
       /         \
   YOLOX        OWLv2
       \         /
           v
   Detection Results
           |
           v
 Bounding Boxes & Exports
```

## Local Development

Clone the repository:

```bash
git clone https://github.com/srivachan-2/VisionAI.git
cd VisionAI
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Build for GitHub Pages:

```bash
npm run build:pages
```

## Privacy

VisionAI processes images and camera frames directly on the user's device. Images are not uploaded to an inference server.

## Performance and Limitations

- Fast mode is optimized for responsive detection.
- Everyday mode requires additional computational resources.
- Inference speed depends on device hardware and browser capabilities.
- Small, partially visible or unfamiliar objects may be missed.
- False-positive detections are possible.
- Comprehensive object recognition accuracy benchmarking remains future work.

## Project Evolution

| Version | Milestone |
|---|---|
| Original | College CNN-based object detection project |
| 2.0 | Modern interface and YOLOX integration |
| 2.1 | Live camera and open-vocabulary detection |
| 2.2 | Model selection and performance improvements |
| 2.3 | Browser-based inference |
| 2.4 | Everyday object recognition and frontend-only deployment |

## Future Improvements

- Faster extended object detection
- Improved small-object recognition
- Object tracking
- Video file analysis
- Mobile performance optimization
- Comprehensive accuracy benchmarking

## Acknowledgements

- YOLOX
- Google Research — OWLv2
- ONNX Runtime
- React and Vite communities

See `NOTICE.txt` for third-party model and software notices.

---

**Developed by [Srivachan](https://github.com/srivachan-2)**

*From a college machine learning project to a publicly deployed browser-based AI application.*