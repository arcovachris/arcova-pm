import { authHeader } from "../lib/api";

// Vercel serverless functions reject request bodies over ~4.5MB, so uploads go in small pieces.
const DIRECT_LIMIT = 4 * 1024 * 1024; // send as-is when under this
const SEGMENT_SECONDS = 100; // 16kHz mono 16-bit WAV ≈ 3.2MB per segment
const TARGET_RATE = 16000;

async function transcribeChunk(blob) {
  const res = await fetch("/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": blob.type || "audio/webm", ...(await authHeader()) },
    body: blob,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || err.error || `Transcription failed (${res.status})`);
  }

  const data = await res.json();
  return data.text;
}

function encodeWav(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

// Decode to 16kHz mono and cut on time boundaries. Byte-slicing a webm/mp4 file would leave
// every piece after the first without container headers, which Whisper cannot read.
async function splitAudioByTime(blob) {
  const ctx = new AudioContext({ sampleRate: TARGET_RATE });
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const mono = new Float32Array(decoded.length);
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      const data = decoded.getChannelData(ch);
      for (let i = 0; i < data.length; i++) mono[i] += data[i] / decoded.numberOfChannels;
    }
    const step = SEGMENT_SECONDS * decoded.sampleRate;
    const segments = [];
    for (let off = 0; off < mono.length; off += step) {
      segments.push(encodeWav(mono.subarray(off, off + step), decoded.sampleRate));
    }
    return segments;
  } finally {
    ctx.close();
  }
}

export async function transcribeAudio(audioBlob, onProgress) {
  if (audioBlob.size <= DIRECT_LIMIT) return transcribeChunk(audioBlob);

  const segments = await splitAudioByTime(audioBlob);
  const results = [];
  for (let i = 0; i < segments.length; i++) {
    if (onProgress) onProgress(i + 1, segments.length);
    results.push(await transcribeChunk(segments[i]));
  }
  return results.join(" ");
}
