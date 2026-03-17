# Chrome Extension (AI Image Detector)

## Behavior
- Runs passively on page load (`content.js`).
- Collects eligible images from the webpage.
- Sends image data to `http://localhost:5000/upload_images`.
- Draws a small confidence tag on each image.
- Stores latest scan data for popup rendering.

## Files
- `manifest.json` — MV3 configuration.
- `content.js` — image collection, API calls, page tags.
- `background.js` — stores latest scan and updates badge count.
- `popup.html`, `popup.js` — displays flagged images and explanations.

## Notes
- This extension relies on a local backend server.
- Some cross-origin images may not be readable in a canvas due to browser security constraints.
