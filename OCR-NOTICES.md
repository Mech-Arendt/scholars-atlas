# OCR third-party notices

- Tesseract.js 7.0.0 — https://github.com/naptha/tesseract.js — Apache-2.0 (OCR-LICENSE.md). The distributed browser and worker bundles retain their license banners and accompanying license notices.
- Tesseract.js-core 7.0.0 — https://github.com/naptha/tesseract.js-core — Apache-2.0 (OCR-CORE-LICENSE.txt). The unmodified LSTM WebAssembly builds are included, with and without SIMD.
- Japanese and English language data from https://github.com/tesseract-ocr/tessdata_fast (Apache-2.0; OCR-LICENSE.md). English data from Debian's tesseract-ocr-eng distribution. Copyright 1988–1995 Hewlett Packard Company, 2006–2022 Google Inc. The models are gzip-compressed without modifying their contents.

SHA-256 of decompressed models:
- jpn: 1f5de9236d2e85f5fdf4b3c500f2d4926f8d9449f28f5394472d9e8d83b91b4d
- eng: 7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2

All OCR computation happens in a local browser Web Worker. The dependencies and language data are served from this repository; images are not sent to an OCR server.


## PaddleOCR.js (optional high-accuracy recognition)

- PaddleOCR.js 0.4.2 / PP-OCRv5: Apache-2.0, https://github.com/PaddlePaddle/PaddleOCR
- ONNX Runtime Web: MIT, https://github.com/microsoft/onnxruntime
- OpenCV.js: Apache-2.0, https://github.com/opencv/opencv
- The official CDN SDK, worker bundle, runtime and public model assets are downloaded for local inference. User images are not submitted to a recognition service.
