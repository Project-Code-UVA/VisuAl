from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import base64
import torch
import torch.nn.functional as F
import numpy as np
from io import BytesIO
from pathlib import Path

from model import DenseNetCustom, transform, device

app = Flask(__name__)
CORS(app)

MODEL_PATH = Path(__file__).resolve().parent / "extension" / "densenet_fake_detector_small.pth"
AI_THRESHOLD = 0.55

model = DenseNetCustom(num_classes=2).to(device)
model.load_state_dict(torch.load(MODEL_PATH, map_location=device))
model.eval()

class_labels = ["real", "fake"]


class ExplainabilityModel:
    """Simple explainability model using image cues + model confidence."""

    def explain(self, image: Image.Image, fake_confidence: float, heatmap: np.ndarray) -> dict:
        arr = np.array(image.convert("RGB"), dtype=np.float32) / 255.0

        channel_var = arr.var(axis=(0, 1)).mean()
        grad_energy = self._gradient_energy(arr)
        heatmap_focus = float(np.percentile(heatmap, 90))

        reasons = []
        if fake_confidence > 0.75:
            reasons.append("The detector is highly confident based on synthetic-style visual statistics.")
        if channel_var < 0.045:
            reasons.append("Color distribution appears unusually uniform, a common sign in generated images.")
        if grad_energy < 0.035:
            reasons.append("Fine-grained texture detail is weaker than expected for natural photography.")
        if heatmap_focus > 0.72:
            reasons.append("Strong localized artifacts were found in salient regions of the image.")

        if not reasons:
            reasons.append("No single artifact dominates, but the aggregate visual pattern aligns with AI-generation cues.")

        return {
            "reasons": reasons,
            "metrics": {
                "color_variance": round(float(channel_var), 4),
                "texture_energy": round(float(grad_energy), 4),
                "heatmap_focus": round(float(heatmap_focus), 4)
            }
        }

    @staticmethod
    def _gradient_energy(arr: np.ndarray) -> float:
        gray = arr.mean(axis=2)
        gx = np.diff(gray, axis=1)
        gy = np.diff(gray, axis=0)
        energy = np.mean(np.abs(gx)) + np.mean(np.abs(gy))
        return float(energy / 2.0)


explainer = ExplainabilityModel()


def create_heatmap(img_tensor: torch.Tensor) -> np.ndarray:
    """Gradient-based saliency heatmap normalized to [0,1]."""
    x = img_tensor.clone().detach().requires_grad_(True)
    output = model(x)
    fake_logit = output[:, 1]
    model.zero_grad(set_to_none=True)
    fake_logit.backward(torch.ones_like(fake_logit))

    grads = x.grad.detach().abs().mean(dim=1).squeeze().cpu().numpy()
    grads = grads - grads.min()
    denom = grads.max() if grads.max() > 0 else 1.0
    grads = grads / denom
    return grads


def predict_and_explain(image: Image.Image) -> dict:
    img_tensor = transform(image).unsqueeze(0).to(device)

    with torch.no_grad():
        outputs = model(img_tensor)
        probs = F.softmax(outputs, dim=1).squeeze().tolist()

    prediction = {label: float(probs[i]) for i, label in enumerate(class_labels)}
    fake_conf = prediction["fake"]

    heatmap = create_heatmap(img_tensor)
    explanation = explainer.explain(image, fake_conf, heatmap)

    return {
        "prediction": prediction,
        "confidence": fake_conf,
        "is_ai_generated": fake_conf >= AI_THRESHOLD,
        "explanation": explanation,
        "threshold": AI_THRESHOLD
    }


@app.route("/upload_images", methods=["POST"])
def upload_images():
    payload_images = request.json.get("images", [])
    results = []

    for idx, item in enumerate(payload_images):
        try:
            b64 = item["image"] if isinstance(item, dict) else item
            src = item.get("src") if isinstance(item, dict) else None
            img_data = base64.b64decode(b64.split(",")[1])
            img = Image.open(BytesIO(img_data)).convert("RGB")

            result = predict_and_explain(img)
            results.append({
                "index": idx,
                "src": src,
                **result
            })
        except Exception as exc:
            results.append({"index": idx, "error": str(exc)})

    return jsonify(results)


if __name__ == "__main__":
    app.run(port=5000)
