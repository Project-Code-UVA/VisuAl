const SERVER_URL = "http://localhost:5000/upload_images";
const MIN_DIMENSION = 96;
const SCAN_BATCH_SIZE = 10;
const PROCESSED_ATTR = "data-ai-detector-processed";

function toAbsoluteUrl(url) {
  try {
    return new URL(url, window.location.href).toString();
  } catch {
    return url;
  }
}

function getPageImages() {
  const imgs = Array.from(document.querySelectorAll("img"));
  return imgs.filter((img) => {
    if (!img || img.getAttribute(PROCESSED_ATTR) === "true") return false;
    if (!img.complete || !img.naturalWidth || !img.naturalHeight) return false;
    if (img.naturalWidth < MIN_DIMENSION || img.naturalHeight < MIN_DIMENSION) return false;
    return true;
  });
}

function imageToBase64(img) {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/jpeg", 0.9));
    } catch (err) {
      reject(err);
    }
  });
}

function ensurePositionedContainer(img) {
  const parent = img.parentElement;
  if (!parent) return null;

  if (getComputedStyle(parent).position === "static") {
    parent.style.position = "relative";
  }

  return parent;
}

function renderTag(img, item) {
  const container = ensurePositionedContainer(img);
  if (!container) return;

  const existing = container.querySelector(`.ai-detector-tag[data-ai-detector-for=\"${item.index}\"]`);
  if (existing) existing.remove();

  const tag = document.createElement("div");
  tag.className = "ai-detector-tag";
  tag.setAttribute("data-ai-detector-for", String(item.index));

  const confidencePct = (item.confidence * 100).toFixed(1);
  const isAi = item.is_ai_generated;

  tag.textContent = isAi
    ? `⚠️ AI-generated (${confidencePct}%)`
    : `✅ Likely real (${confidencePct}%)`;

  tag.style.position = "absolute";
  tag.style.top = "6px";
  tag.style.right = "6px";
  tag.style.padding = "4px 8px";
  tag.style.borderRadius = "6px";
  tag.style.fontSize = "12px";
  tag.style.fontWeight = "600";
  tag.style.fontFamily = "Arial, sans-serif";
  tag.style.background = isAi ? "rgba(191, 45, 36, 0.9)" : "rgba(38, 128, 57, 0.9)";
  tag.style.color = "#fff";
  tag.style.zIndex = "2147483646";

  container.appendChild(tag);
}

async function analyzeImages(images) {
  const payload = [];

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    try {
      const encoded = await imageToBase64(img);
      payload.push({
        index: i,
        src: toAbsoluteUrl(img.currentSrc || img.src || ""),
        image: encoded
      });
    } catch (error) {
      console.warn("AI detector failed to encode image", error);
    }
  }

  if (!payload.length) return [];

  const response = await fetch(SERVER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ images: payload })
  });

  if (!response.ok) {
    throw new Error(`AI detector server error: ${response.status}`);
  }

  return response.json();
}

async function scanAndAnnotate() {
  const images = getPageImages();
  if (!images.length) return;

  const allResults = [];

  for (let i = 0; i < images.length; i += SCAN_BATCH_SIZE) {
    const batch = images.slice(i, i + SCAN_BATCH_SIZE);
    const batchResults = await analyzeImages(batch);

    batchResults.forEach((result) => {
      const target = batch[result.index];
      if (!target) return;

      target.setAttribute(PROCESSED_ATTR, "true");
      if (!result.error) {
        renderTag(target, result);
      }

      allResults.push(result);
    });
  }

  chrome.runtime.sendMessage({
    type: "AI_DETECTION_RESULTS",
    pageUrl: window.location.href,
    pageTitle: document.title,
    results: allResults,
    timestamp: Date.now()
  });
}

const observer = new MutationObserver(() => {
  clearTimeout(window.__aiDetectorDebounce);
  window.__aiDetectorDebounce = setTimeout(() => {
    scanAndAnnotate().catch((err) => console.warn("AI detection scan error", err));
  }, 900);
});

scanAndAnnotate().catch((err) => console.warn("AI detection start error", err));
observer.observe(document.body, { childList: true, subtree: true });
