// Offscreen document — handles MediaRecorder in MV3
// Background cannot use getUserMedia/MediaRecorder directly, so this doc does it.

let recorder = null;
let chunks = [];

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "OFFSCREEN_START") {
    startRecording(msg.streamId);
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === "OFFSCREEN_STOP") {
    stopRecording();
    sendResponse({ ok: true });
    return false;
  }
});

async function startRecording(streamId) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: "tab",
          chromeMediaSourceId: streamId,
        },
      },
      video: false,
    });

    chunks = [];

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
      ? "audio/webm"
      : "";

    recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: recorder.mimeType });
      const buffer = await blob.arrayBuffer();

      chrome.runtime.sendMessage({
        type: "OFFSCREEN_DATA",
        buffer: Array.from(new Uint8Array(buffer)),
        mimeType: recorder.mimeType,
      });

      stream.getTracks().forEach((t) => t.stop());
      recorder = null;
      chunks = [];
    };

    recorder.start(1000);
  } catch (err) {
    chrome.runtime.sendMessage({ type: "OFFSCREEN_ERROR", error: err.message });
  }
}

function stopRecording() {
  if (recorder && recorder.state !== "inactive") {
    recorder.stop();
  }
}
