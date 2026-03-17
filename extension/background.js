const KEY = "latestScan";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "AI_DETECTION_RESULTS") return;

  const flagged = (message.results || []).filter((r) => r.is_ai_generated && !r.error);
  const latestScan = {
    pageUrl: message.pageUrl,
    pageTitle: message.pageTitle,
    timestamp: message.timestamp,
    total: (message.results || []).length,
    flaggedCount: flagged.length,
    flagged: flagged.slice(0, 30)
  };

  chrome.storage.local.set({ [KEY]: latestScan }, () => {
    chrome.action.setBadgeBackgroundColor({ color: flagged.length > 0 ? "#bf2d24" : "#268039" });
    chrome.action.setBadgeText({ text: flagged.length > 0 ? String(flagged.length) : "" });
    sendResponse({ ok: true });
  });

  return true;
});
