import { useState, useRef, useCallback } from "react";

function getSupportedMimeType() {
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [recordMode, setRecordMode] = useState(null); // 'mic' | 'tab'

  const recorderRef = useRef(null);
  const streamsRef = useRef([]);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const resolveStopRef = useRef(null);

  const cleanup = () => {
    streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streamsRef.current = [];
  };

  const startTimer = () => {
    setDuration(0);
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  // mode: 'mic' | 'tab'
  const startRecording = useCallback(async (mode = "mic") => {
    setError(null);
    setAudioBlob(null);
    setDuration(0);
    setRecordMode(mode);
    chunksRef.current = [];
    cleanup();

    try {
      let stream;

      if (mode === "mic") {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } else {
        // Tab / system audio — shows Chrome's tab picker, user selects their meeting tab
        // Request minimal video so Chrome allows it, then discard the video track
        stream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: { width: 1, height: 1, frameRate: 1 },
        });
        // Drop the video track — audio only
        stream.getVideoTracks().forEach((t) => t.stop());
      }

      streamsRef.current.push(stream);

      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        setAudioBlob(blob);
        if (resolveStopRef.current) { resolveStopRef.current(blob); resolveStopRef.current = null; }
      };

      recorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
      startTimer();

      // Handle user stopping share from the browser UI
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        stopTimer();
        setIsRecording(false);
        recorder.stop();
        cleanup();
      });

    } catch (err) {
      cleanup();
      setRecordMode(null);
      if (err.name === "NotAllowedError") {
        setError("Permission denied. Please allow access when prompted.");
      } else if (err.name === "NotFoundError") {
        setError("No audio source found.");
      } else {
        setError(err.message || "Failed to start recording.");
      }
    }
  }, []);

  const stopRecording = useCallback(() => {
    return new Promise((resolve) => {
      stopTimer();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        resolveStopRef.current = resolve;
        recorderRef.current.stop();
      } else {
        resolve(null);
      }
      cleanup();
      setIsRecording(false);
    });
  }, []);

  const resetRecording = useCallback(() => {
    setAudioBlob(null);
    setDuration(0);
    setError(null);
    setRecordMode(null);
    chunksRef.current = [];
  }, []);

  return { isRecording, duration, error, audioBlob, recordMode, startRecording, stopRecording, resetRecording };
}
