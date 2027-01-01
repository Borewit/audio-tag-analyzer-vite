import { expect, it } from "vitest";
import { currentIndex } from "./playback";

it("finds the last item which has started", () => {
  expect(currentIndex([2, 5, 9], 1)).toBe(-1);
  expect(currentIndex([2, 5, 9], 5)).toBe(1);
  expect(currentIndex([2, 5, 9], 100)).toBe(2);
  expect(currentIndex([undefined, undefined], 3)).toBe(-1);
  expect(currentIndex([], 3)).toBe(-1);
});
