import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(process.env.APP_URL || "http://localhost:5173");
await page.screenshot({
  path: "/tmp/audio-analyzer-desktop.png",
  fullPage: true,
});
const sampleDir =
  process.env.SAMPLE_DIR ||
  fileURLToPath(new URL("../../music-metadata/test/samples", import.meta.url));
const files = [
  "id3v2.4.mp3",
  "MusicBrainz-Picard-tags.flac",
  "MusicBrainz - Beth Hart - Sinner's Prayer.m4a",
  "MusicBrainz - Beth Hart - Sinner's Prayer [id3v2.3].wav",
];
await page
  .locator("input[type=file]")
  .setInputFiles(files.map((f) => `${sampleDir}/${f}`));
await page
  .locator("audio")
  .waitFor()
  .catch(async (error) => {
    console.error(await page.locator("body").innerText());
    throw error;
  });
await page.waitForFunction(
  () => document.querySelectorAll(".file-check").length === 4,
);
assert.equal(await page.locator(".file-item").count(), 4);
for (let i = 0; i < 4; i++) {
  await page.locator(".file-select").nth(i).click();
  await page.locator("audio").waitFor();
  await page.getByRole("button", { name: "Native tags", exact: true }).click();
  assert.ok(await page.locator(".native-group").count());
  await page.getByRole("button", { name: "Common tags", exact: true }).click();
  if (i === 3) {
    const row = (name) =>
      page
        .locator(".tag-row")
        .filter({
          has: page.locator("code", { hasText: new RegExp(`^${name}$`) }),
        })
        .locator(".tag-value");
    const recordingUrl =
      "https://musicbrainz.org/recording/f151cb94-c909-46a8-ad99-fb77391abfb8";
    const recordingLink = row("mbRecordingId").getByRole("link");
    assert.equal(await recordingLink.getAttribute("href"), recordingUrl);
    assert.equal(await recordingLink.innerText(), recordingUrl);
    assert.equal(await recordingLink.getAttribute("target"), "_blank");
    assert.equal(
      await row("title").getByRole("link").getAttribute("href"),
      recordingUrl,
    );
    const artistLinks = row("artists").getByRole("link");
    assert.deepEqual(await artistLinks.allTextContents(), [
      "Beth Hart",
      "Joe Bonamassa",
    ]);
    assert.equal(
      await artistLinks.nth(1).getAttribute("href"),
      "https://musicbrainz.org/artist/984f8239-8fe1-4683-9c54-10ffb14439e9",
    );
    assert.equal(await row("artist").getByRole("link").count(), 0);
    await page
      .getByRole("button", { name: "Native tags", exact: true })
      .click();
    assert.ok(
      await page.locator(`.native-group a[href="${recordingUrl}"]`).count(),
    );
    await page
      .getByRole("button", { name: "Common tags", exact: true })
      .click();
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.setViewportSize({ width: 1440, height: 1100 });
  }
  await page
    .getByRole("textbox", { name: "Search tags" })
    .fill("impossible-tag-search");
  await page.getByText("No tags match your search.").waitFor();
  await page.getByRole("textbox", { name: "Search tags" }).fill("");
  await page
    .getByRole("button", { name: "Media details", exact: true })
    .click();
  assert.ok((await page.locator(".tag-row").count()) > 3);
  assert.ok(await page.getByRole("heading", { name: /^Audio track / }).count());
}
await page.locator(".file-select").first().click();
await page.getByRole("button", { name: "Overview", exact: true }).click();
await page.screenshot({
  path: "/tmp/audio-analyzer-loaded.png",
  fullPage: true,
});
const downloadPromise = page.waitForEvent("download");
await page
  .getByRole("button", { name: "Export metadata as JSON", exact: true })
  .click();
const download = await downloadPromise;
assert.ok(download.suggestedFilename().endsWith(".metadata.json"));
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({
  path: "/tmp/audio-analyzer-mobile.png",
  fullPage: true,
});
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.locator("input[type=file]").setInputFiles({
  name: "broken.txt",
  mimeType: "text/plain",
  buffer: Buffer.from("not an audio file"),
});
await page
  .getByRole("heading", { name: "We couldn’t read this file" })
  .waitFor();
await page
  .getByRole("button", { name: "Remove broken.txt", exact: true })
  .click();
assert.equal(await page.locator(".file-item").count(), 4);
await page.getByRole("button", { name: "Clear all", exact: true }).click();
await page
  .getByRole("heading", { name: "Read every tag in your audio files" })
  .waitFor();
assert.deepEqual(errors, []);
// A generated PCM WAV verifies actual playback without copyrighted fixtures.
const wav = Buffer.alloc(44 + 16000 * 2);
wav.write("RIFF", 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24);
wav.writeUInt32LE(16000, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(wav.length - 44, 40);
for (let i = 0; i < 16000; i++)
  wav.writeInt16LE(
    Math.round(Math.sin((i * 2 * Math.PI * 220) / 8000) * 500),
    44 + i * 2,
  );
await page
  .locator("input[type=file]")
  .setInputFiles({ name: "playback.wav", mimeType: "audio/wav", buffer: wav });
await page.locator("audio").waitFor();
await page.locator("audio").evaluate(async (audio) => {
  audio.muted = true;
  await audio.play();
});
await page.waitForFunction(
  () => document.querySelector("audio").currentTime > 0,
);
// The tone of 220 Hz is the note A3: number 57, where the spectrum starts at 16.
await page.waitForTimeout(300);
await page.locator("audio").evaluate(async (audio) => {
  audio.currentTime = 0;
  audio.muted = false;
  await audio.play();
});
await page.waitForTimeout(700);
const loudestNote = await page.locator(".spectrum").evaluate((canvas) => {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  const heights = Array.from({ length: 120 }, (_, i) => {
    const x = Math.floor(((i + 0.4) * width) / 120);
    let count = 0;
    for (let y = 0; y < height; y++)
      if (data[(y * width + x) * 4] === 255) count++;
    return count;
  });
  return 16 + heights.indexOf(Math.max(...heights));
});
assert.equal(loudestNote, 57);
await page.locator("audio").evaluate((audio) => audio.pause());
// A recorded video is shown, without a spectrum.
const video = await page.evaluate(async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 90;
  const context = canvas.getContext("2d");
  const recorder = new MediaRecorder(canvas.captureStream(25), {
    mimeType: "video/webm;codecs=vp8",
  });
  const chunks = [];
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  const stopped = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start();
  for (let i = 0; i < 15; i++) {
    context.fillStyle = `rgb(${i * 15}, 80, 120)`;
    context.fillRect(0, 0, 160, 90);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  recorder.stop();
  await stopped;
  return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
});
await page.locator("input[type=file]").setInputFiles({
  name: "recording.webm",
  mimeType: "video/webm",
  buffer: Buffer.from(video),
});
await page.locator("video").waitFor();
await page.waitForFunction(
  () => document.querySelector("video").videoWidth === 160,
);
assert.equal(await page.locator(".spectrum").count(), 0);
// CAF often has no browser MIME type; parser selection must retain the filename.
const caf = Buffer.alloc(68 + 8000 * 2);
caf.write("caff", 0);
caf.writeUInt16BE(1, 4);
caf.write("desc", 8);
caf.writeBigInt64BE(32n, 12);
caf.writeDoubleBE(8000, 20);
caf.write("lpcm", 28);
caf.writeUInt32BE(2, 36);
caf.writeUInt32BE(1, 40);
caf.writeUInt32BE(1, 44);
caf.writeUInt32BE(16, 48);
caf.write("data", 52);
caf.writeBigInt64BE(BigInt(caf.length - 64), 56);
await page.locator("input[type=file]").setInputFiles({
  name: "filename-detection.caf",
  mimeType: "",
  buffer: caf,
});
// Chrome cannot play CAF: its metadata is shown without a player.
await page.getByText("Your browser cannot play this file.").waitFor();
assert.equal(await page.locator("audio").isVisible(), false);
await page.getByRole("button", { name: "Media details", exact: true }).click();
const audioTrack = page.locator(".native-group").filter({
  has: page.getByRole("heading", { name: "Audio track 1", exact: true }),
});
assert.match(await audioTrack.innerText(), /Sample rate: 8 kHz/);
assert.match(await audioTrack.innerText(), /1 seconds/);
assert.match(await audioTrack.innerText(), /Bit depth: 16-bit/);
assert.match(await audioTrack.innerText(), /PCM\s+Name: pcm_s16be\s+ID: lpcm/);
assert.match(await page.locator(".chips").innerText(), /CAF\s+PCM/);
assert.deepEqual(errors, []);
// The demo track, its chapter titles within native tags, and the code example.
await page.getByRole("button", { name: "Clear all", exact: true }).click();
await page.getByRole("button", { name: "Try a demo track" }).click();
await page
  .getByRole("heading", { name: "Hidden in Plain Sound", exact: true })
  .waitFor();
await page.getByRole("button", { name: "Native tags", exact: true }).click();
assert.match(await page.locator(".native-group").innerText(), /Arpeggio/);
assert.equal(
  await page
    .getByRole("link", { name: "How ID3v2.4 maps to common tags" })
    .getAttribute("href"),
  "https://borewit.github.io/music-metadata/doc/mapping/?formats=ID3v2.4",
);
await page.getByRole("button", { name: "Overview", exact: true }).click();
assert.equal(
  await page
    .getByRole("link", { name: "title", exact: true })
    .getAttribute("href"),
  "https://borewit.github.io/music-metadata/doc/mapping/#title",
);
await page.locator("audio").evaluate((audio) => (audio.muted = true));
await page.getByRole("button", { name: "0:05 Arpeggio" }).click();
await page.waitForFunction(
  () => document.querySelector("audio").currentTime > 5,
);
await page
  .locator(".timeline [aria-current]", { hasText: "then notes fill in" })
  .waitFor();
const liveLyrics = page.locator(".live-lyrics p");
await page.locator(".live-lyrics .singing", { hasText: "fill" }).waitFor();
assert.deepEqual(await liveLyrics.allTextContents(), [
  "then notes fill in the space between",
  "Each word you read here has its time",
]);
// Lyrics are exported with the times of the lines, or also those of the words.
for (const [name, line] of [
  ["LRC", "[00:05.000]then notes fill in the space between"],
  ["LRC with word times", "[00:05.000]<00:05.000>then <00:05.625>notes "],
]) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("button", { name: `Export lyrics as ${name}`, exact: true })
      .click(),
  ]);
  assert.equal(file.suggestedFilename(), "demo-track.lrc");
  const lines = readFileSync(await file.path(), "utf8").split("\n");
  assert.ok(lines[1].startsWith(line), lines[1]);
}
// The position is kept when the timeline is shown again while paused.
await page.locator("audio").evaluate((audio) => audio.pause());
await page.getByRole("button", { name: "Common tags", exact: true }).click();
await page.getByRole("button", { name: "Overview", exact: true }).click();
await page
  .locator(".timeline [aria-current]", { hasText: "Arpeggio" })
  .waitFor();
await page.getByRole("link", { name: "Use it in your app" }).first().click();
const code = page.getByLabel("Code example");
assert.match(
  await code.innerText(),
  /parseBlob[^]*common\.title; \/\/ "Hidden in Plain Sound"/,
);
await page.context().grantPermissions(["clipboard-write"]);
await page.getByRole("button", { name: "Copy code" }).click();
await page.getByText("Copied", { exact: true }).waitFor();
await page.getByRole("button", { name: "Node.js", exact: true }).click();
assert.equal(await page.getByText("Copied", { exact: true }).count(), 0);
assert.match(await code.innerText(), /parseFile\("demo-track\.mp3"/);
// The files are kept when going back.
await page.getByRole("link", { name: "Back to your files" }).click();
await page.locator(".file-item").waitFor();
assert.equal(await page.locator(".file-item").count(), 1);
assert.deepEqual(errors, []);
await browser.close();
console.log(
  "Browser checks passed: five audio formats including CAF without a MIME type, the spectrum of a tone, video, media tracks, independent results, tabs, search, JSON download, mobile overflow, malformed file, removal, and clear all.",
);
