import { useEffect, useRef, useState, type RefObject } from "react";
import { Headphones, MonitorPlay } from "lucide-react";
import type { LyricLine, LyricWord } from "./metadata";
import { useCurrentIndex, type MediaRef } from "./playback";
import {
  firstNote,
  isBlackKey,
  noteCount,
  noteFrequency,
  noteLevels,
  octaveName,
} from "./spectrum";

const minDecibels = -85;
const maxDecibels = -20;
const keyHeight = 12;
const labelHeight = 24;

function draw(canvas: HTMLCanvasElement, levels?: number[]) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const scale = window.devicePixelRatio || 1;
  const { clientWidth: width, clientHeight: height } = canvas;
  if (canvas.width !== Math.round(width * scale))
    canvas.width = Math.round(width * scale);
  if (canvas.height !== Math.round(height * scale))
    canvas.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  const step = width / noteCount;
  const base = height - keyHeight - labelHeight;
  const gap = step > 5 ? 1.5 : 0.5;
  // Leaves out every other label when there is no room for the frequency.
  const narrow = width < 700;
  context.font = `13px ${getComputedStyle(canvas).fontFamily}`;
  for (let i = 0; i < noteCount; i++) {
    const note = firstNote + i;
    const x = i * step;
    context.fillStyle = isBlackKey(note) ? "#0a1722" : "#c3d1dd";
    context.fillRect(x, base, step - 0.5, keyHeight);
    const octave = octaveName(note);
    if (octave) {
      context.fillStyle = "#3a566e";
      context.fillRect(x, 0, 1, base);
      const frequency = noteFrequency(note);
      context.fillStyle = "#c3d1dd";
      if (!narrow)
        context.fillText(
          `${octave}  ${frequency < 1000 ? Math.round(frequency) : `${(frequency / 1000).toFixed(1)}k`}`,
          x,
          height - 6,
        );
      else if ((note / 12) % 2 === 0) context.fillText(octave, x, height - 6);
    }
    const level = levels?.[i] ?? -Infinity;
    const share = Math.min(
      1,
      (level - minDecibels) / (maxDecibels - minDecibels),
    );
    if (share > 0) {
      context.fillStyle = "#ff9f1c";
      context.fillRect(x, base * (1 - share), step - gap, base * share);
    }
  }
}

/** Shows which notes sound: each octave is equally wide, with a bar for each semitone. */
function Spectrum({ media }: { media: MediaRef }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = media.current;
    const target = canvas.current;
    if (!element || !target) return;
    let audio: AudioContext | undefined;
    let analyser: AnalyserNode | undefined;
    let bins = new Float32Array(0);
    let levels: number[] | undefined;
    let frame = 0;
    function update() {
      if (!target || !element) return;
      if (audio && analyser) {
        analyser.getFloatFrequencyData(bins);
        levels = noteLevels(bins, audio.sampleRate / analyser.fftSize);
      }
      draw(target, levels);
      frame = element.paused ? 0 : requestAnimationFrame(update);
    }
    function start() {
      if (!element) return;
      // Browsers only allow an audio context to start after the user selected play.
      if (!audio) {
        audio = new AudioContext();
        analyser = audio.createAnalyser();
        // Long enough to tell apart neighbouring notes from about 200 Hz.
        analyser.fftSize = 16384;
        analyser.smoothingTimeConstant = 0.3;
        bins = new Float32Array(analyser.frequencyBinCount);
        // From here on the sound of the element only goes through the audio context.
        const source = audio.createMediaElementSource(element);
        source.connect(audio.destination);
        source.connect(analyser);
      }
      audio.resume().catch(() => {});
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    const resize = new ResizeObserver(() => draw(target, levels));
    resize.observe(target);
    element.addEventListener("play", start);
    if (!element.paused) start();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      element.removeEventListener("play", start);
      audio?.close().catch(() => {});
    };
  }, [media]);
  return (
    <canvas
      ref={canvas}
      className="spectrum"
      role="img"
      aria-label="Sound spectrum during playback, from low to high notes"
    />
  );
}

/** Lights up each word when it is sung. */
function Words({ words, media }: { words: LyricWord[]; media: MediaRef }) {
  const index = useCurrentIndex(
    words.map(({ start }) => start),
    media,
  );
  return words.map(({ text }, i) => (
    <span
      key={i}
      className={i === index ? "singing" : i < index ? undefined : "upcoming"}
    >
      {text}
    </span>
  ));
}
/** The line which is sung now, followed by the next one. */
function LiveLyrics({ lines, media }: { lines: LyricLine[]; media: MediaRef }) {
  const index = useCurrentIndex(
    lines.map(({ start }) => start),
    media,
  );
  return (
    <div className="live-lyrics" role="group" aria-label="Current lyrics">
      <p>
        {lines[index]?.words ? (
          <Words key={index} words={lines[index].words} media={media} />
        ) : (
          lines[index]?.text || "♪"
        )}
      </p>
      <p>{lines[index + 1]?.text}</p>
    </div>
  );
}

/** Plays a file: shows the video when it has one, and otherwise the spectrum of the sound. */
export function Player({
  url,
  name,
  hasVideo,
  media,
  lyrics,
}: {
  url?: string;
  name: string;
  hasVideo: boolean;
  media: MediaRef;
  lyrics: LyricLine[];
}) {
  const [failed, setFailed] = useState(false);
  // A browser may play the sound of a video without supporting its video codec.
  const [soundOnly, setSoundOnly] = useState(false);
  const showVideo = hasVideo && !soundOnly;
  const synchronized = lyrics.some(({ start }) => start !== undefined);
  const properties = {
    controls: true,
    hidden: failed,
    preload: "metadata",
    src: url,
    onError: () => setFailed(true),
    "aria-label": `Play ${name}`,
  } as const;
  return (
    <div className="player">
      <div className="player-label">
        {showVideo ? <MonitorPlay size={18} /> : <Headphones size={18} />}
        <span>
          {failed
            ? "No playback"
            : showVideo
              ? "Watch this file"
              : "Listen to this file"}
        </span>
      </div>
      {!showVideo && !failed && <Spectrum media={media} />}
      {!failed && synchronized && <LiveLyrics lines={lyrics} media={media} />}
      {hasVideo ? (
        <video
          {...properties}
          ref={media as RefObject<HTMLVideoElement | null>}
          className={soundOnly ? "sound-only" : undefined}
          playsInline
          onLoadedMetadata={(e) =>
            setSoundOnly(e.currentTarget.videoWidth === 0)
          }
        />
      ) : (
        <audio
          {...properties}
          ref={media as RefObject<HTMLAudioElement | null>}
        />
      )}
      {failed ? (
        <p className="muted">
          Your browser cannot play this file. You can still explore its
          metadata.
        </p>
      ) : (
        soundOnly && (
          <p className="muted">
            Your browser cannot show this video, but it can play the sound.
          </p>
        )
      )}
    </div>
  );
}
