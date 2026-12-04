// Background service worker — MV3
// When user clicks the extension icon on their meeting tab:
//   1. Get a stream ID consumable by the Arcova PM content script (consumerTabId)
//   2. Send just the tiny stream ID to the content script — no large buffer transfer
//   3. Content script records locally and creates a blob URL in-page — no size limit issues

let recording = false;

chrome.action.onClicked.addListener(async (tab) => {
  if (recording) {
    // Tell all Arcova tabs to stop recording
    notifyArcovaTabs({ type: "STOP_RECORDING" });
    return;
  }

  try {
    // Find the Arcova PM tab (localhost)
    const arcovaTabs = await chrome.tabs.query({ url: "http://localhost:*/*" });
    if (!arcovaTabs.length) {
      // No Arcova PM tab open — show badge error
      chrome.action.setBadgeText({ text: "ERR" });
      chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
      setTimeout(() => chrome.action.setBadgeText({ text: "" }), 3000);
      return;
    }

    const arcovaTab = arcovaTabs[0];

    // consumerTabId = Arcova PM tab — its content script will call getUserMedia with this ID
    // This captures the tab where the icon was clicked (the meeting tab)
    const streamId = await chrome.tabCapture.getMediaStreamId({
      consumerTabId: arcovaTab.id,
    });

    recording = true;
    chrome.action.setBadgeText({ text: "REC" });
    chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
    chrome.action.setTitle({ title: "Arcova PM — Recording… click to stop" });

    // Send streamId to the Arcova PM content script
    chrome.tabs.sendMessage(arcovaTab.id, { type: "START_RECORDING", streamId });
  } catch (err) {
    recording = false;
    chrome.action.setBadgeText({ text: "" });
    notifyArcovaTabs({ type: "CAPTURE_ERROR", error: err.message });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Content script signals recording stopped
  if (msg.type === "RECORDING_STOPPED") {
    recording = false;
    chrome.action.setBadgeText({ text: "" });
    chrome.action.setTitle({ title: "Arcova PM — Click to record this tab" });
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === "GET_STATUS") {
    sendResponse({ recording });
    return false;
  }
});

async function notifyArcovaTabs(msg) {
  const tabs = await chrome.tabs.query({ url: "http://localhost:*/*" });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
  }
}
