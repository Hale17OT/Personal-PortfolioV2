// Seven original instrumental arrangements. No sampled music.
import fs from "node:fs";
const songs = [
  ["movn", 112, 45, "garage", [0, 7, 10, 14, 7, 3, 10, 12]],
  ["shoptr", 98, 48, "funk", [0, 4, 7, 12, 9, 7, 4, 2]],
  ["checklist-app", 76, 50, "piano", [0, 7, 12, 16, 14, 7, 9, 4]],
  ["power-platform", 120, 43, "house", [0, 7, 12, 7, 3, 10, 15, 10]],
  ["folder-icon-generator", 92, 53, "marimba", [0, 4, 7, 11, 14, 12, 7, 4]],
  ["power-canvas", 128, 40, "arpeggio", [0, 12, 7, 19, 3, 15, 10, 22]],
  ["ninth", 140, 38, "breakbeat", [0, 0, 7, 10, 12, 10, 7, 3]],
];
const rate = 44100,
  duration = 20,
  size = rate * duration,
  hz = (n) => 440 * 2 ** ((n - 69) / 12),
  tau = Math.PI * 2;
for (const [id, bpm, root, style, melody] of songs) {
  const left = new Float32Array(size),
    right = new Float32Array(size);
  let seed = 100 + root;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  const beat = 60 / bpm;
  function note(at, len, pitch, amp, instrument, pan = 0) {
    const f = hz(pitch),
      offset = Math.round(at * rate);
    for (let i = 0; i < len * rate && offset + i < size; i++) {
      const t = i / rate;
      let x = 0;
      if (instrument === "kick")
        x =
          Math.sin(tau * (47 * t + 7 * (1 - Math.exp(-t * 32)))) *
          Math.exp(-t * 14);
      else if (instrument === "hat") x = noise() * Math.exp(-t * 75) * 0.5;
      else if (instrument === "snare")
        x =
          (noise() * 0.65 + Math.sin(tau * 180 * t) * 0.25) * Math.exp(-t * 23);
      else if (instrument === "bass")
        x =
          (Math.sin(tau * f * t) + 0.2 * Math.sin(tau * f * 2 * t)) *
          Math.exp(-t * 3) *
          Math.min(t * 140, 1);
      else if (instrument === "pad")
        x =
          (Math.sin(tau * f * t) + 0.25 * Math.sin(tau * f * 1.003 * t)) *
          Math.sin((Math.PI * t) / len) *
          0.5;
      else {
        const decay = style === "piano" ? 3.4 : style === "marimba" ? 8 : 6;
        const overtone = style === "marimba" ? 3.98 : 2;
        x =
          (Math.sin(tau * f * t) +
            0.3 * Math.sin(tau * f * overtone * t) * Math.exp(-t * 8) +
            0.1 * Math.sin(tau * f * 3 * t)) *
          Math.exp(-t * decay) *
          Math.min(1, t * 350);
      }
      const v = x * amp * Math.min(1, (len - t) * 70);
      left[offset + i] += v * (0.75 - pan * 0.25);
      right[offset + i] += v * (0.75 + pan * 0.25);
      if (!["kick", "hat", "snare", "bass"].includes(instrument)) {
        const delay = offset + i + Math.round(beat * 0.75 * rate);
        if (delay < size) {
          left[delay] += v * 0.16 * (1 + pan);
          right[delay] += v * 0.16 * (1 - pan);
        }
      }
    }
  }
  const harmony = [0, style === "funk" ? 5 : 3, style === "piano" ? 7 : 8, 5];
  for (let bar = 0; bar * beat * 4 < duration; bar++) {
    const base = root + harmony[bar % 4],
      at = bar * beat * 4;
    for (const c of [0, style === "funk" || style === "marimba" ? 4 : 3, 7, 14])
      note(at, beat * 4, base + 12 + c, 0.035, "pad", c / 14 - 0.5);
    const div = style === "arpeggio" ? 8 : style === "piano" ? 4 : 8;
    for (let k = 0; k < div; k++)
      note(
        at + (k * beat * 4) / div + (style === "funk" && k % 2 ? 0.035 : 0),
        style === "piano" ? 1.8 : 0.7,
        base + 24 + melody[(k + bar * 2) % 8],
        style === "piano" ? 0.14 : 0.095,
        "pluck",
        Math.sin(k * 1.8) * 0.7,
      );
    if (style === "piano") {
      note(at, 1.5, base, 0.13, "bass");
      note(at + beat * 2, 1.4, base + 7, 0.1, "bass");
      continue;
    }
    for (let k = 0; k < 8; k++) {
      const t = at + (k * beat) / 2;
      if (style !== "marimba" || k % 2 === 0)
        note(t, 0.09, 0, k % 2 ? 0.032 : 0.022, "hat", k % 2 ? 0.6 : -0.6);
      if (k === 2 || k === 6)
        note(t, 0.22, 0, style === "breakbeat" ? 0.12 : 0.065, "snare");
      const kicks =
        style === "house"
          ? [0, 2, 4, 6]
          : style === "garage"
            ? [0, 3, 4, 7]
            : style === "breakbeat"
              ? [0, 3, 5]
              : [0, 4];
      if (kicks.includes(k)) {
        note(t, 0.45, 0, 0.2, "kick");
        note(t + 0.035, beat * 0.8, base + (k === 4 ? 7 : 0), 0.14, "bass");
      }
    }
  }
  const pcm = Buffer.alloc(size * 4);
  let peak = 0;
  for (let n = 0; n < size; n++)
    peak = Math.max(peak, Math.abs(left[n]), Math.abs(right[n]));
  for (let n = 0; n < size; n++) {
    const fade = Math.min(1, n / rate / 0.25, (duration - n / rate) / 1.3),
      gain = 0.8 / Math.max(peak, 0.8);
    pcm.writeInt16LE(
      Math.round(Math.tanh(left[n] * gain) * fade * 32767),
      n * 4,
    );
    pcm.writeInt16LE(
      Math.round(Math.tanh(right[n] * gain) * fade * 32767),
      n * 4 + 2,
    );
  }
  const h = Buffer.alloc(44);
  h.write("RIFF");
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  fs.mkdirSync("brag-output/shared", { recursive: true });
  fs.writeFileSync(`brag-output/shared/${id}.wav`, Buffer.concat([h, pcm]));
}
fs.writeFileSync(
  "brag-output/shared/scores.json",
  JSON.stringify(
    songs.map(([id, bpm, key, style]) => ({
      id,
      bpm,
      key,
      style,
      license: "Original synthesis; no third-party samples",
    })),
    null,
    2,
  ),
);
console.log("Composed seven distinct stereo scores.");
