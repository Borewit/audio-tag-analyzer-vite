import { useEffect, useRef, useState, type RefObject } from "react";

export type MediaRef = RefObject<HTMLMediaElement | null>;

/** Index of the last item which has started, or -1. */
export function currentIndex(
  starts: (number | undefined)[],
  time: number,
): number {
  return starts.reduce<number>(
    (last, start, i) => (start !== undefined && start <= time ? i : last),
    -1,
  );
}
/** Follows playback, and returns the index of the last item which has started. */
export function useCurrentIndex(
  starts: (number | undefined)[],
  media: MediaRef,
): number {
  const [index, setIndex] = useState(-1);
  const latest = useRef(starts);
  latest.current = starts;
  useEffect(() => {
    const element = media.current;
    if (!element) return;
    let frame = 0;
    function update() {
      if (!element) return;
      cancelAnimationFrame(frame);
      // Only renders when the index changes.
      setIndex(currentIndex(latest.current, element.currentTime));
      // More often than the timeupdate event, which may be a quarter of a second late.
      if (!element.paused) frame = requestAnimationFrame(update);
    }
    // The player may have been used before this was shown.
    update();
    const events = ["play", "pause", "seeking", "timeupdate"];
    events.forEach((name) => element.addEventListener(name, update));
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((name) => element.removeEventListener(name, update));
    };
  }, [media]);
  return index;
}
