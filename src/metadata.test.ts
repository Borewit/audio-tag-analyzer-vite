import { describe, expect, it } from "vitest";
import {
  lrcToLyrics,
  LyricsContentType,
  TimestampFormat,
  TrackType,
} from "music-metadata";
import {
  bytes,
  chapterTime,
  commonMappingUrl,
  lyricLines,
  nativeMappingUrl,
  preferredLyrics,
  toLrc,
  display,
  duration,
  formatEntries,
  formatNames,
  json,
  label,
  trackEntries,
  trackType,
  webUrl,
} from "./metadata";
describe("human-readable metadata", () => {
  it("preserves zero and false values", () => {
    expect(display(false)).toBe("No");
    expect(display(0)).toBe("0");
  });
  it("formats units without losing original duration precision", () => {
    expect(display(44100, "sampleRate")).toBe("44.1 kHz");
    expect(display(320000, "bitrate")).toBe("320 kbps");
    expect(display(61.234, "duration")).toBe("1:01 (61.234 seconds)");
    expect(duration(3601)).toBe("1:00:01");
    expect(duration()).toBe("—");
    expect(bytes(0)).toBe("0 B");
  });
  it("handles unknown tags, nested values and repeated native values", () => {
    expect(label("futureCustomTag")).toBe("Future Custom Tag");
    expect(
      display([{ text: "hello", language: "eng" }, { text: "world" }]),
    ).toContain("Text: world");
  });
  it("exports complete binary data and supports big integers", () => {
    const exported = JSON.parse(
      json({ data: new Uint8Array([0, 255, 128]), count: 3n }),
    );
    expect(exported).toEqual({
      data: { type: "Uint8Array", data: [0, 255, 128] },
      count: "3",
    });
  });
  it("distinguishes complete media statistics from audio properties", () => {
    expect(label("containerDuration")).toBe("Media duration");
    expect(label("overallBitrate")).toBe("Overall file bitrate");
    expect(display(121.234, "containerDuration")).toBe(
      "2:01 (121.234 seconds)",
    );
    expect(display(1536000, "overallBitrate")).toBe("1536 kbps");
  });
  it("converts chapter timestamps with their time scale", () => {
    const chapter = { title: "Two", start: 17507, end: 1111632 };
    expect(chapterTime({ ...chapter, timeScale: 1000 })).toBe("0:17 – 18:31");
    expect(chapterTime({ title: "One", start: 61 })).toBe("1:01");
    expect(display([{ ...chapter, timeScale: 1000 }], "chapters")).toBe(
      "0:17 – 18:31 Two",
    );
    expect(
      display(
        [
          {
            title: "",
            start: 0,
            url: { url: "https://example.org/notes", description: "Notes" },
          },
        ],
        "chapters",
      ),
    ).toBe("0:00 Untitled chapter Notes https://example.org/notes");
  });
  it("formats custom tags and links only web addresses", () => {
    expect(display([{ name: "Source", value: "WEB" }], "customTags")).toBe(
      "Source: WEB",
    );
    expect(webUrl("https://example.org/")).toBe("https://example.org/");
    for (const value of [
      "javascript:alert(1)",
      "www.example.org",
      "https://",
      1,
    ])
      expect(webUrl(value)).toBeUndefined();
  });
  it("lists the tags of a track separately", () => {
    expect(
      trackEntries({
        id: 1,
        common: { title: "b" },
        native: { iTunes: [{ id: "a", value: "b" }] },
      }),
    ).toEqual([["id", 1]]);
    expect(display(90, "rotation")).toBe("90° clockwise");
  });
  it("shows codec objects in place of the deprecated codec texts", () => {
    const codec = { name: "aac", id: "mp4a", profile: "LC" } as const;
    expect(display(codec, "codec")).toBe(
      "AAC LC\nName: aac\nID: mp4a\nProfile: LC",
    );
    expect(display({ id: "text" }, "codec")).toBe("text\nID: text");
    expect(display({}, "codec")).toBe("Unknown");
    expect(
      trackEntries({
        codec,
        codecId: "mp4a",
        codecName: "MPEG-4/AAC",
        codecProfile: "LC",
        common: {},
        native: {},
      }),
    ).toEqual([["codec", codec]]);
    expect(
      formatEntries({
        audioCodec: codec,
        codec: "MPEG-4/AAC",
        codecProfile: "LC",
        tagTypes: [],
        trackInfo: [],
      }),
    ).toEqual([
      ["audioCodec", codec],
      ["tagTypes", []],
    ]);
  });
  it("names the container and codecs of a file without repeating them", () => {
    const format = { tagTypes: [], trackInfo: [] };
    expect(
      formatNames({
        ...format,
        container: "MPEG-4",
        audioCodec: { name: "aac", profile: "LC" },
        videoCodec: { name: "hevc" },
      }),
    ).toEqual(["MPEG-4", "AAC LC", "H.265/HEVC"]);
    expect(
      formatNames({
        ...format,
        container: "FLAC",
        audioCodec: { name: "flac" },
      }),
    ).toEqual(["FLAC"]);
    expect(formatNames(format)).toEqual(["Audio"]);
  });
  it("formats nested track properties with their units", () => {
    const entries = trackEntries({
      id: 0,
      type: TrackType.video,
      duration: 1.5,
      flagDefault: false,
      video: { frameRate: 29.97, pixelWidth: 1920, pixelHeight: 1080 },
      common: {},
      native: {},
    });
    expect(entries).toContainEqual(["type", "Video"]);
    expect(entries).toContainEqual(["id", 0]);
    expect(entries).toContainEqual(["flagDefault", false]);
    expect(display(entries.find(([key]) => key === "video")?.[1])).toBe(
      "Frame rate: 29.97 fps\nPixel width: 1920\nPixel height: 1080",
    );
    expect(
      display({
        samplingFrequency: 48000,
        outputSamplingFrequency: 96000,
        bitDepth: 24,
      }),
    ).toBe(
      "Sample rate: 48 kHz\nOutput sample rate: 96 kHz\nBit depth: 24-bit",
    );
    expect(display({ numerator: 1, denominator: 48000 }, "timeBase")).toBe(
      "1/48000 seconds per tick",
    );
    expect(trackType(TrackType.audio)).toBe("Audio");
    expect(trackType(TrackType.subtitle)).toBe("Subtitle");
    expect(trackType(TrackType.metadata)).toBe("Metadata");
    expect(trackType()).toBe("Unknown");
    expect(trackType(999)).toBe("Unknown (999)");
  });
});
it("shows and exports the items of a map", () => {
  const value = { frames: new Map([["TIT2", "Intro"]]) };
  expect(display(value)).toBe("Frames: TIT2: Intro");
  expect(JSON.parse(json(value))).toEqual({ frames: { TIT2: "Intro" } });
});
it("links tags to the mapping of music-metadata", () => {
  const page = "https://borewit.github.io/music-metadata/doc/mapping/";
  expect(commonMappingUrl("title")).toBe(`${page}#title`);
  expect(commonMappingUrl("chapters")).toBeUndefined();
  expect(nativeMappingUrl("ID3v2.3")).toBe(`${page}?formats=ID3v2.3`);
  expect(nativeMappingUrl("unknown")).toBeUndefined();
});
it("lists the lines of lyrics, with their time when synchronized", () => {
  const contentType = LyricsContentType.lyrics;
  expect(
    lyricLines({
      contentType,
      timeStampFormat: TimestampFormat.milliseconds,
      syncText: [
        { text: "One", timestamp: 0 },
        { text: "Two", timestamp: 2500 },
      ],
    }),
  ).toEqual([
    { text: "One", start: 0 },
    { text: "Two", start: 2.5 },
  ]);
  const unsynchronized = {
    contentType,
    timeStampFormat: TimestampFormat.notSynchronized,
    syncText: [],
  };
  expect(lyricLines({ ...unsynchronized, text: "One\nTwo" })).toEqual([
    { text: "One" },
    { text: "Two" },
  ]);
  expect(lyricLines(unsynchronized)).toEqual([]);
});
it("prefers synchronized lyrics", () => {
  const contentType = LyricsContentType.lyrics;
  const plain = {
    contentType,
    timeStampFormat: TimestampFormat.notSynchronized,
    text: "Plain",
    syncText: [],
  };
  const timed = {
    contentType,
    timeStampFormat: TimestampFormat.milliseconds,
    syncText: [{ text: "Timed", timestamp: 1000 }],
  };
  expect(preferredLyrics([plain, timed])).toEqual([
    { text: "Timed", start: 1 },
  ]);
  expect(preferredLyrics([plain])).toEqual([{ text: "Plain" }]);
  expect(preferredLyrics()).toEqual([]);
});
describe("words with their own time", () => {
  const sync = (...entries: [number, string][]) =>
    lyricLines({
      contentType: LyricsContentType.lyrics,
      timeStampFormat: TimestampFormat.milliseconds,
      syncText: entries.map(([timestamp, text]) => ({ timestamp, text })),
    });
  const lines = [
    {
      text: "One two",
      start: 1,
      words: [
        { text: "One ", start: 1 },
        { text: "two", start: 1.5 },
      ],
    },
    {
      text: "Strangers",
      start: 4,
      words: [
        { text: "Strang", start: 4 },
        { text: "ers", start: 4.5 },
      ],
    },
    { text: "", start: 6 },
  ];
  it("joins them at a line break before a line", () => {
    expect(
      sync(
        [1000, "One "],
        [1500, "two"],
        [4000, "\nStrang"],
        [4500, "ers"],
        [6000, "\n"],
      ),
    ).toEqual(lines);
  });
  it("joins them at a line break after a line", () => {
    expect(
      sync([1000, "One "], [1500, "two\n"], [4000, "Strang"], [4500, "ers"]),
    ).toEqual(lines.slice(0, 2));
  });
  it("reads them from enhanced LRC, as in Vorbis comments", () => {
    expect(
      sync(
        [1000, "<00:01.00>One <00:01.50>two<00:02.00>"],
        [4000, "Strang<00:04.50>ers"],
        [6000, ""],
      ),
    ).toEqual(lines);
  });
  it("keeps spaces which have a time of their own", () => {
    expect(
      sync([1000, "<00:01.00>One<00:01.25> <00:01.50>two"], [4000, "Next"])[0],
    ).toEqual(lines[0]);
  });
  it("keeps the time of a single word which starts after its line", () => {
    const [line] = sync([1000, "<00:02.00>Hello"]);
    expect(line).toEqual({
      text: "Hello",
      start: 1,
      words: [{ text: "Hello", start: 2 }],
    });
    for (const before of [[], lines.slice(0, 1)]) {
      const lrc = toLrc(
        [
          ...before,
          { ...line, start: 3, words: [{ text: "Hello", start: 4 }] },
        ],
        true,
      );
      const last = lrc?.trimEnd().split("\n").pop();
      expect(last).toBe("[00:03.000]<00:04.000>Hello");
      // The line and the word keep their times when read back.
      expect(sync([3000, last!.slice("[00:03.000]".length)])).toEqual([
        { text: "Hello", start: 3, words: [{ text: "Hello", start: 4 }] },
      ]);
    }
  });
  it("keeps whole lines apart when only some end with a line break", () => {
    expect(
      sync(
        [1000, "First full line"],
        [2000, "Second full line"],
        [3000, "Third full line\n"],
      ),
    ).toEqual([
      { text: "First full line", start: 1 },
      { text: "Second full line", start: 2 },
      { text: "Third full line", start: 3 },
    ]);
  });
  it("accepts a carriage return as line break", () => {
    const entries = (end: string): [number, string][] => [
      [1000, "One "],
      [1500, `two${end}`],
      [4000, "Three "],
      [4500, `four${end}`],
    ];
    expect(sync(...entries("\r"))).toEqual(sync(...entries("\n")));
    expect(sync(...entries("\r")).map(({ start }) => start)).toEqual([1, 4]);
  });
  it("keeps an empty line until the next word", () => {
    expect(sync([1000, "One"], [2000, "\n"], [5000, "Two"])).toEqual([
      { text: "One", start: 1 },
      { text: "", start: 2 },
      { text: "Two", start: 5 },
    ]);
    expect(sync([1000, "One"], [5000, "\n"], [5000, "Two"])).toEqual([
      { text: "One", start: 1 },
      { text: "Two", start: 5 },
    ]);
  });
  it("keeps lines without words", () => {
    expect(sync([1000, "I <3 you"], [2000, "Two"])).toEqual([
      { text: "I <3 you", start: 1 },
      { text: "Two", start: 2 },
    ]);
    expect(sync([1000, "One\n"], [2000, "Two\n"])).toEqual([
      { text: "One", start: 1 },
      { text: "Two", start: 2 },
    ]);
  });
});
describe("LRC export", () => {
  const lines = [
    {
      text: "One two",
      start: 1,
      words: [
        { text: "One ", start: 1 },
        { text: "two", start: 1.5 },
      ],
    },
    { text: "Plain line", start: 4 },
    { text: "", start: 66 },
  ];
  it("writes the time of each line", () => {
    expect(toLrc(lines)?.trimEnd()).toBe(
      "[00:01.000]One two\n[00:04.000]Plain line\n[01:06.000]",
    );
  });
  it("writes the time of each word when known", () => {
    expect(toLrc(lines, true)?.trimEnd()).toBe(
      "[00:01.000]<00:01.000>One <00:01.500>two\n[00:04.000]Plain line\n[01:06.000]",
    );
  });
  it("has nothing to write for lyrics without times", () => {
    expect(toLrc([{ text: "One" }])).toBeUndefined();
  });
});
describe("enhanced LRC as stored in a file", () => {
  const read = (lrc: string) =>
    lyricLines(lrcToLyrics(lrc)!, { vorbis: [{ id: "LYRICS", value: lrc }] });
  const words = (...entries: [string, number][]) =>
    entries.map(([text, start]) => ({ text, start }));
  it("applies the offset to the words as well", () => {
    const lrc = "[00:03.00]<00:03.00>One <00:03.50>two\n[00:05.00]Next";
    expect(read(`[offset:+1000]\n${lrc}`)).toEqual([
      { text: "One two", start: 2, words: words(["One ", 2], ["two", 2.5]) },
      { text: "Next", start: 4 },
    ]);
    expect(read(`[offset:-500]\n${lrc}`)[0].words).toEqual(
      words(["One ", 3.5], ["two", 4]),
    );
  });
  it("takes the offset from the tag which holds the lyrics", () => {
    const line = "<00:03.00>One <00:03.50>two";
    const other = `[offset:+9000]\n[00:03.00]${line}`;
    const lrc = `[offset:+1000]\n[00:03.00]${line}\n[00:05.00]Next`;
    const [first] = lyricLines(lrcToLyrics(lrc)!, {
      vorbis: [line, other, lrc].map((value) => ({ id: "COMMENT", value })),
    });
    expect(first.words).toEqual(words(["One ", 2], ["two", 2.5]));
  });
  it("ignores another tag which cannot be parsed", () => {
    const lrc = "[offset:+1000]\n[00:03.00]<00:03.00>One <00:03.50>two";
    const broken = `[offset:0]\n[00:01.00]Other${"\n".repeat(100_001)}`;
    expect(() => lrcToLyrics(broken)).toThrow();
    const [line] = lyricLines(lrcToLyrics(lrc)!, {
      vorbis: [broken, lrc].map((value) => ({ id: "COMMENT", value })),
    });
    expect(line.words).toEqual(words(["One ", 2], ["two", 2.5]));
  });
  it("moves the words of a line which is repeated", () => {
    const lines = read(
      "[00:12.00][01:15.00]<00:12.20>One <00:12.50>two\n[00:20.00]Next",
    );
    expect(lines.map((line) => line.words)).toEqual([
      words(["One ", 12.2], ["two", 12.5]),
      undefined,
      words(["One ", 75.2], ["two", 75.5]),
    ]);
  });
  it("accepts a colon before the fraction, or no fraction", () => {
    expect(read("[00:01.50]<00:01:50>One <00:02>two")).toEqual([
      { text: "One two", start: 1.5, words: words(["One ", 1.5], ["two", 2]) },
    ]);
  });
  it("exports each line as one line", () => {
    const lines = [
      { text: "Hello world", start: 3, words: words(["Hello world", 4]) },
      { text: "Several words here", start: 6 },
      { text: "ab", start: 8, words: words(["a", 8], ["b", 9]) },
      { text: "And several more", start: 10 },
    ];
    const lrc = toLrc(lines, true)!;
    expect(lrc.split("\n")).toEqual([
      "[00:03.000]<00:04.000>Hello world",
      "[00:06.000]Several words here",
      "[00:08.000]<00:08.000>a<00:09.000>b",
      "[00:10.000]And several more",
    ]);
    expect(read(lrc)).toEqual(lines);
  });
});
