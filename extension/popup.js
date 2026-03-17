const meta = document.getElementById("meta");
const status = document.getElementById("status");
const list = document.getElementById("list");

function createChip(text, isAlert) {
  const chip = document.createElement("span");
  chip.className = `chip ${isAlert ? "alert" : "ok"}`;
  chip.textContent = text;
  return chip;
}

function renderFlag(item) {
  const card = document.createElement("div");
  card.className = "item";

  const conf = document.createElement("div");
  conf.className = "conf";
  conf.textContent = `Confidence: ${(item.confidence * 100).toFixed(1)}%`;
  card.appendChild(conf);

  const reasonTitle = document.createElement("div");
  reasonTitle.textContent = "Why it looks AI-generated:";
  reasonTitle.style.marginTop = "6px";
  card.appendChild(reasonTitle);

  const reasons = document.createElement("ul");
  (item.explanation?.reasons || []).forEach((reason) => {
    const li = document.createElement("li");
    li.textContent = reason;
    reasons.appendChild(li);
  });
  card.appendChild(reasons);

  const source = document.createElement("div");
  source.className = "url";
  source.textContent = item.src || "Unknown source image";
  card.appendChild(source);

  return card;
}

chrome.storage.local.get(["latestScan"], ({ latestScan }) => {
  if (!latestScan) {
    meta.textContent = "No scans yet. Open any webpage with images to start passive analysis.";
    status.appendChild(createChip("Idle", false));
    return;
  }

  const when = new Date(latestScan.timestamp).toLocaleTimeString();
  meta.textContent = `Last scan: ${when} • ${latestScan.total} image(s) analyzed`;

  if (latestScan.flaggedCount > 0) {
    status.appendChild(createChip(`${latestScan.flaggedCount} flagged`, true));
  } else {
    status.appendChild(createChip("No AI-generated images flagged", false));
  }

  list.innerHTML = "";
  latestScan.flagged.forEach((item) => {
    list.appendChild(renderFlag(item));
  });
});
