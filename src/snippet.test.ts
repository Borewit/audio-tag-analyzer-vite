import { expect, it } from "vitest";
import type { ParsedMetadata } from "./metadata";
import { literal, snippet, snippetText } from "./snippet";

const metadata = {
  common: { title: "Home", artists: ["A", "B"] },
  format: {
    tagTypes: ["ID3v2.4"],
    audioCodec: { name: "mp3", profile: "MPEG-1", bitrateMode: "CBR" },
    duration: 2.5,
  },
  native: { "ID3v2.4": [] },
  quality: { warnings: [] },
  tracks: [],
} as unknown as ParsedMetadata;

it("shows the values of the file, and omits missing ones", () => {
  const text = snippetText(snippet(metadata, "a.mp3", "browser"));
  expect(text).toContain("await parseBlob(file, {");
  expect(text).toContain('common.title; // "Home"');
  expect(text).toContain('common.artists; // ["A","B"]');
  expect(text).toContain("format.duration; // 2.5");
  expect(text).not.toContain("common.album");
  expect(text).not.toContain("undefined");
});
it("reads a file by name in Node.js", () => {
  const text = snippetText(snippet(metadata, 'a "b".mp3', "node"));
  expect(text).toContain("getCodecDisplayName, parseFile }");
  expect(text).toContain('await parseFile("a \\"b\\".mp3", {');
  expect(text).not.toContain("document");
});
it("does not import the codec helper without a codec", () => {
  const text = snippetText(
    snippet(
      { ...metadata, format: { tagTypes: [] } } as unknown as ParsedMetadata,
      "a.mp3",
      "node",
    ),
  );
  expect(text).not.toContain("getCodecDisplayName");
});
it("keeps untrusted tags within a comment", () => {
  expect(literal("a\nb\u2028c\u2029d")).toBe('"a\\nb\\u2028c\\u2029d"');
  expect(
    snippetText(snippet(metadata, "a\u2028b.mp3", "node")).includes("\u2028"),
  ).toBe(false);
  expect(Array.from(literal("x".repeat(500)))).toHaveLength(60);
});
it("shows how to read a file when none is selected", () => {
  const text = snippetText(snippet(undefined, "song.mp3", "node"));
  expect(text).toContain('await parseFile("song.mp3", {');
  expect(text).toContain("console.log(common, format, native, tracks);");
  expect(text).not.toContain("//");
});
