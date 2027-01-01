// Creates src/assets/demo-track.mp3: a synthesized tune,
// with tags written by music-metadata. Requires ffmpeg and a Chromium browser.
// Usage: CHROMIUM_PATH=/usr/bin/google-chrome node scripts/make-demo-track.mjs
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LyricsContentType, TimestampFormat, updateFile } from "music-metadata";

const target = fileURLToPath(
  new URL("../src/assets/demo-track.mp3", import.meta.url),
);
const rate = 44100;
const beat = 60 / 96;
const bars = 8;
const seconds = bars * 4 * beat;
const samples = Math.round(seconds * rate);
const mix = [new Float64Array(samples), new Float64Array(samples)];
const frequency = (note) => 440 * 2 ** ((note - 69) / 12);

function play(note, start, length, volume, pan, harmonics) {
  const from = Math.round(start * rate);
  const count = Math.round(length * rate);
  for (let i = 0; i < count && from + i < samples; i++) {
    const t = i / rate;
    const envelope =
      Math.min(1, t / 0.01) *
      Math.exp((-3 * t) / length) *
      Math.min(1, (count - i) / (0.02 * rate));
    let value = 0;
    harmonics.forEach((level, n) => {
      value += level * Math.sin(2 * Math.PI * frequency(note) * (n + 1) * t);
    });
    mix[0][from + i] += value * envelope * volume * (1 - pan);
    mix[1][from + i] += value * envelope * volume * (1 + pan);
  }
}
const chords = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [48, 55, 60, 64],
  [55, 59, 62, 67],
];
for (let bar = 0; bar < bars; bar++) {
  const chord = chords[bar % 4];
  const start = bar * 4 * beat;
  play(chord[0] - 12, start, 4 * beat, 0.2, 0, [1, 0.4, 0.1]);
  for (const note of chord)
    play(note, start, 4 * beat, 0.05, -0.2, [1, 0.2, 0.1]);
  if (bar < 2) continue;
  for (let step = 0; step < 8; step++)
    play(
      chord[[0, 2, 1, 3, 2, 1, 3, 2][step]] + 12,
      start + (step * beat) / 2,
      beat,
      0.1,
      step % 2 ? 0.4 : -0.4,
      [1, 0.3, 0.15, 0.05],
    );
}
const pcm = Buffer.alloc(samples * 4);
for (let i = 0; i < samples; i++)
  mix.forEach((channel, c) => {
    const fade = Math.min(1, (samples - i) / rate);
    pcm.writeInt16LE(
      Math.round(Math.tanh(channel[i] * fade) * 32000),
      i * 4 + c * 2,
    );
  });

const bar = (x, height, color) =>
  `<rect x="${x}" y="${300 - height / 2}" width="26" height="${height}" rx="13" fill="${color}"/>`;
const cover = `<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
  <rect width="600" height="600" fill="#14283A"/>
  ${[90, 190, 130, 290, 380, 240, 330, 170, 220, 100]
    .map((h, i) => bar(72 + i * 48, h, i === 4 ? "#FF9F1C" : "#ffffff"))
    .join("")}
</svg>`;

const dir = mkdtempSync(join(tmpdir(), "demo-track-"));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  await page.setContent(cover);
  const image = await page.screenshot({ type: "jpeg", quality: 85 });
  writeFileSync(join(dir, "tune.pcm"), pcm);
  execFileSync("ffmpeg", [
    ...["-v", "error", "-y", "-f", "s16le", "-ar", `${rate}`, "-ac", "2"],
    ...["-i", join(dir, "tune.pcm"), "-c:a", "libmp3lame", "-b:a", "96k"],
    ...["-map_metadata", "-1", "-id3v2_version", "0", target],
  ]);
  await updateFile(target, {
    title: "Hidden in Plain Sound",
    artists: ["The Tag Readers", "Vera Bitrate"],
    artist: "The Tag Readers feat. Vera Bitrate",
    album: "Notes Between the Frames",
    albumArtist: "The Tag Readers",
    composers: ["Vera Bitrate"],
    genres: ["Electronic", "Ambient"],
    date: "2027",
    trackNumber: 3,
    trackTotal: 9,
    discNumber: 1,
    discTotal: 1,
    bpm: 96,
    key: "Am",
    language: "eng",
    copyright: "Generated for Audio Tag Analyzer",
    comments: [
      { text: "Every tag in this file was written by music-metadata." },
    ],
    picture: [
      {
        format: "image/jpeg",
        type: "Cover (front)",
        description: "Waveform cover",
        data: image,
      },
    ],
    lyrics: [
      {
        contentType: LyricsContentType.lyrics,
        timeStampFormat: TimestampFormat.milliseconds,
        language: "eng",
        // A word on each beat; a line break starts a new line.
        syncText: [
          "Two quiet bars to set the scene",
          "then notes fill in the space between",
          "Each word you read here has its time",
          "kept in a tag, beside the rhyme",
        ].flatMap((line, i) =>
          line.split(/(?<= )/).map((word, n) => ({
            text: i > 0 && n === 0 ? `\n${word}` : word,
            timestamp: (i * 8 + n) * beat * 1000,
          })),
        ),
      },
    ],
    chapters: [
      { title: "Pad intro", start: 0, end: 2 * 4 * beat },
      { title: "Arpeggio", start: 2 * 4 * beat, end: 6 * 4 * beat },
      { title: "Outro", start: 6 * 4 * beat, end: seconds },
    ],
  });
} finally {
  await browser.close();
  rmSync(dir, { recursive: true });
}
