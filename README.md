# VisuAl — AI Image Detector Extension

Chrome extension + Flask inference backend that **passively scans webpage images** and flags images likely to be AI-generated.

## Features
- Passive scanning of `<img>` elements on any loaded webpage.
- Inline tag overlay on images:
  - ⚠️ AI-generated (confidence)
  - ✅ Likely real (confidence)
- Extension badge count for flagged images.
- Popup summary containing:
  - number of flagged images
  - confidence per image
  - explainability reasons
- Backend split into:
  - **Detection model** (real vs fake classifier)
  - **Explainability model** (uses original image + heatmap-like saliency + detector output)

## Project layout
- `server.py` — Flask API for image detection + explanation.
- `model.py` — DenseNet model wrapper and transforms.
- `extension/` — Chrome extension files (content, background, popup, manifest).

## Run locally
1. Install Python dependencies (`flask`, `flask-cors`, `torch`, `torchvision`, `pillow`, `numpy`).
2. Start backend:
   ```bash
   python server.py
   ```
3. In Chrome, open `chrome://extensions`.
4. Enable **Developer mode**.
5. Click **Load unpacked** and select the `extension/` folder.
6. Visit any page with images.
7. Open extension popup to see flagged images and explainability details.

## API
`POST /upload_images`

Request body:
```json
{
  "images": [
    {
      "src": "https://example.com/image.jpg",
      "image": "data:image/jpeg;base64,..."
    }
  ]
}
```

Response item:
```json
{
  "index": 0,
  "src": "https://example.com/image.jpg",
  "prediction": {"real": 0.12, "fake": 0.88},
  "confidence": 0.88,
  "is_ai_generated": true,
  "threshold": 0.55,
  "explanation": {
    "reasons": ["..."],
    "metrics": {
      "color_variance": 0.0301,
      "texture_energy": 0.0212,
      "heatmap_focus": 0.811
    }
  }
}
```
