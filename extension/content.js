// Content script — records tab audio locally, no large buffer transfers
// Background sends a stream ID; this script calls getUserMedia and records in-page.

let recorder = null;
let chunks = [];
let activeStream = null;
let micRecorder = null;
let micChunks = [];

// Listen for messages from the web app
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (!event.data || event.data.source !== "arcova-pm") return;

  const { action } = event.data;

  if (action === "CHECK_EXTENSION") {
    window.postMessage({ source: "arcova-ext", type: "EXTENSION_PRESENT", version: "1.0.4" }, "*");
    return;
  }

  if (action === "STOP_TAB_CAPTURE") {
    stopCapture();
    return;
  }

  if (action === "GET_STATUS") {
    chrome.runtime.sendMessage({ type: "GET_STATUS" }, (res) => {
      if (res) window.postMessage({ source: "arcova-ext", type: "STATUS", recording: res.recording }, "*");
    });
    return;
  }
});

// Listen for messages from background
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "START_RECORDING") {
    startCapture(msg.streamId, msg.includeMic);
  }

  if (msg.type === "STOP_RECORDING") {
    stopCapture();
  }

  if (msg.type === "CAPTURE_ERROR") {
    window.postMessage({ source: "arcova-ext", type: "CAPTURE_ERROR", error: msg.error }, "*");
  }
});

async function startCapture(streamId, includeMic) {
  if (recorder) {
    window.postMessage({ source: "arcova-ext", type: "CAPTURE_ERROR", error: "Already recording." }, "*");
    return;
  }

  try {
    // Get the meeting tab's audio stream using the stream ID from background
    const tabStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: "tab",
          chromeMediaSourceId: streamId,
        },
      },
      video: false,
    });

    let recordStream = tabStream;
    activeStream = tabStream;

    // Optionally merge microphone
    if (includeMic) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const ctx = new AudioContext();
        const tabSrc = ctx.createMediaStreamSource(tabStream);
        const micSrc = ctx.createMediaStreamSource(micStream);
        const dest = ctx.createMediaStreamDestination();
        tabSrc.connect(dest);
        micSrc.connect(dest);
        recordStream = dest.stream;
        // Track mic stream separately for cleanup
        activeStream = { getTracks: () => [...tabStream.getTracks(), ...micStream.getTracks()] };
      } catch {
        // Mic unavailable — tab audio only
      }
    }

    chunks = [];

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
      ? "audio/webm"
      : "";

    recorder = mimeType
      ? new MediaRecorder(recordStream, { mimeType })
      : new MediaRecorder(recordStream);

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType });
      const url = URL.createObjectURL(blob);

      window.postMessage(
        { source: "arcova-ext", type: "CAPTURE_COMPLETE", blobUrl: url, mimeType: recorder.mimeType },
        "*"
      );

      activeStream?.getTracks().forEach((t) => t.stop());
      recorder = null;
      chunks = [];
      activeStream = null;

      // Notify background recording is done
      chrome.runtime.sendMessage({ type: "RECORDING_STOPPED" }).catch(() => {});
    };

    recorder.start(1000);
    window.postMessage({ source: "arcova-ext", type: "CAPTURE_STARTED" }, "*");
  } catch (err) {
    recorder = null;
    chunks = [];
    activeStream?.getTracks().forEach((t) => t.stop());
    activeStream = null;
    window.postMessage({ source: "arcova-ext", type: "CAPTURE_ERROR", error: err.message }, "*");
  }
}

function stopCapture() {
  if (recorder && recorder.state !== "inactive") {
    recorder.stop();
  } else if (!recorder) {
    window.postMessage({ source: "arcova-ext", type: "CAPTURE_ERROR", error: "Not recording." }, "*");
  }
}

// Announce presence
window.postMessage({ source: "arcova-ext", type: "EXTENSION_PRESENT", version: "1.0.4" }, "*");
