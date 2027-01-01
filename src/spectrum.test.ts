import { expect, it } from "vitest";
import {
  firstNote,
  isBlackKey,
  noteCount,
  noteFrequency,
  noteLevels,
  octaveName,
} from "./spectrum";

const binWidth = 48000 / 16384;
function loudest(frequency: number): number {
  const bins = new Float32Array(8192).fill(-100);
  bins[Math.round(frequency / binWidth)] = -20;
  const levels = noteLevels(bins, binWidth);
  return firstNote + levels.indexOf(Math.max(...levels));
}

it("places notes at their frequency", () => {
  expect(noteFrequency(69)).toBe(440);
  expect(noteFrequency(60)).toBeCloseTo(261.63, 2);
  expect(octaveName(60)).toBe("C4");
  expect(octaveName(61)).toBeUndefined();
  expect([60, 61, 64, 65, 70].map(isBlackKey)).toEqual([
    false,
    true,
    false,
    false,
    true,
  ]);
});
it("covers the audible range", () => {
  expect(noteFrequency(firstNote)).toBeCloseTo(20.6, 1);
  expect(noteFrequency(firstNote + noteCount - 1)).toBeCloseTo(19912, 0);
});
it("finds the note of a tone", () => {
  expect(loudest(110)).toBe(45);
  expect(loudest(440)).toBe(69);
  expect(loudest(4186)).toBe(108);
});
it("has no level above the highest frequency, or in silence", () => {
  const levels = noteLevels(new Float32Array(64).fill(-50), 62.5);
  expect(levels).toHaveLength(noteCount);
  expect(levels.at(-1)).toBe(-Infinity);
  const silence = noteLevels(new Float32Array(8192).fill(-Infinity), binWidth);
  expect(silence.every((level) => level === -Infinity)).toBe(true);
});
