/** MIDI numbers of the first (E0, 20.6 Hz) and last (D♯10, 19.9 kHz) note shown: ten octaves. */
export const firstNote = 16;
export const noteCount = 120;

/** Frequency in Hz of a MIDI note number, in equal temperament with A4 at 440 Hz. */
export function noteFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}
export function isBlackKey(note: number): boolean {
  return [1, 3, 6, 8, 10].includes(note % 12);
}
/** Name of the C which starts an octave, or undefined for other notes. */
export function octaveName(note: number): string | undefined {
  return note % 12 === 0 ? `C${note / 12 - 1}` : undefined;
}
/**
 * Level of each note in decibels: of the strongest frequency within a quarter tone.
 * @param bins - Result of `AnalyserNode.getFloatFrequencyData`
 * @param binWidth - Distance between two bins in Hz
 */
export function noteLevels(bins: Float32Array, binWidth: number): number[] {
  return Array.from({ length: noteCount }, (_, i) => {
    const note = firstNote + i;
    const first = Math.ceil(noteFrequency(note - 0.5) / binWidth);
    const last = Math.floor(noteFrequency(note + 0.5) / binWidth);
    if (first >= bins.length) return -Infinity;
    if (first <= last) return Math.max(...bins.subarray(first, last + 1));
    // Low notes are closer to each other than the bins: take a value in between.
    const position = noteFrequency(note) / binWidth;
    const index = Math.floor(position);
    const next = bins[index + 1] ?? -Infinity;
    if (!Number.isFinite(bins[index]) || !Number.isFinite(next))
      return -Infinity;
    return bins[index] + (next - bins[index]) * (position - index);
  });
}
