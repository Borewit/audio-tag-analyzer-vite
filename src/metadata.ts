import {
  getCodecDisplayName,
  lrcToLyrics,
  lyricsToLrc,
  TimestampFormat,
  TrackType,
  type IAudioMetadata,
  type IChapter,
  type ICodec,
  type ICommonTagsResult,
  type IFormat,
  type ILyricsTag,
  type ISharedTagsResult,
  type ITrack,
} from "music-metadata";

/** Metadata received from the worker: structured cloning drops the accessor methods of `common`. */
export type ParsedTrack = Omit<ITrack, "common"> & {
  common: ISharedTagsResult;
};
export type ParsedMetadata = Omit<IAudioMetadata, "common" | "tracks"> & {
  common: ICommonTagsResult;
  tracks: ParsedTrack[];
};

export const labels: Record<string, string> = {
  albumArtistSort: "Album artist sort name",
  artistSort: "Artist sort name",
  albumSort: "Album sort title",
  titleSort: "Title sort name",
  composerSort: "Composer sort name",
  bpm: "Tempo (BPM)",
  isrcs: "ISRC",
  asin: "ASIN",
  originalDate: "Original release date",
  originalYear: "Original release year",
  date: "Release date",
  releaseDate: "Specific release date",
  customTags: "Custom tags",
  urls: "Web links",
  djMixers: "DJ mixers",
  "performer:instrument": "Performers",
  hdVideo: "HD video",
  stik: "Media kind (stik)",
  tvShow: "TV show",
  tvShowSort: "TV show sort name",
  tvSeason: "TV season",
  tvEpisode: "TV episode",
  tvEpisodeId: "TV episode ID",
  tvNetwork: "TV network",
  podcastId: "Podcast ID",
  podcastUrl: "Podcast URL",
  acoustId: "AcoustID",
  acoustIdFingerprint: "AcoustID fingerprint",
  musicIpPuid: "MusicIP PUID",
  musicIpFingerprint: "MusicIP fingerprint",
  itunesCddb1: "iTunes CDDB",
  discogsArtistId: "Discogs artist ID",
  discogsReleaseId: "Discogs release ID",
  discogsLabelId: "Discogs label ID",
  discogsMasterReleaseId: "Discogs master release ID",
  audioCodec: "Audio codec",
  videoCodec: "Video codec",
  id: "ID",
  bitrateMode: "Bitrate mode",
  vbrQuality: "VBR quality",
  numberOfChannels: "Channels",
  bitsPerSample: "Bit depth",
  sampleRate: "Sample rate",
  tagTypes: "Tag formats",
  audioMD5: "Audio MD5",
  numberOfSamples: "Sample count",
  containerDuration: "Media duration",
  overallBitrate: "Overall file bitrate",
  hasAudio: "Contains audio",
  hasVideo: "Contains video",
  samplingFrequency: "Sample rate",
  outputSamplingFrequency: "Output sample rate",
  bitDepth: "Bit depth",
  frameRate: "Frame rate",
  pixelWidth: "Pixel width",
  sphericalXml: "Spherical video XML",
  pixelHeight: "Pixel height",
  flagEnabled: "Enabled",
  flagDefault: "Default track",
  flagForced: "Forced track",
  replayGainTrackGain: "ReplayGain track gain",
  replayGainTrackPeak: "ReplayGain track peak",
  replayGainTrackGainRatio: "ReplayGain track gain ratio",
  replayGainTrackPeakRatio: "ReplayGain track peak ratio",
  replayGainTrackMinMax: "ReplayGain track min/max",
  replayGainTrackRange: "ReplayGain track range",
  replayGainAlbumGain: "ReplayGain album gain",
  replayGainAlbumPeak: "ReplayGain album peak",
  replayGainAlbumMinMax: "ReplayGain album min/max",
  replayGainAlbumRange: "ReplayGain album range",
  replayGainReferenceLoudness: "ReplayGain reference loudness",
  replayGainUndo: "ReplayGain undo",
  mbRecordingId: "MusicBrainz recording ID",
  mbReleaseTrackId: "MusicBrainz release track ID",
  mbReleaseId: "MusicBrainz release ID",
  mbArtistId: "MusicBrainz artist ID",
  mbAlbumArtistId: "MusicBrainz album artist ID",
  mbReleaseGroupId: "MusicBrainz release group ID",
  mbWorkId: "MusicBrainz work ID",
  mbDiscId: "MusicBrainz disc ID",
  mbTrmId: "MusicBrainz TRM ID",
  mbComposerId: "MusicBrainz composer ID",
  mbOriginalArtistId: "MusicBrainz original artist ID",
  mbOriginalReleaseId: "MusicBrainz original release ID",
  picture: "Embedded artwork",
};
export function trackType(type?: ITrack["type"]): string {
  const name = Object.entries(TrackType).find(
    ([, value]) => value === type,
  )?.[0];
  return name
    ? label(name)
    : type === undefined
      ? "Unknown"
      : `Unknown (${type})`;
}
/** Deprecated by music-metadata in favour of the codec objects. */
const deprecatedCodecKeys = ["codecId", "codecName", "codecProfile"];
/** Technical properties of a track; its tags are in `common` and `native`. */
export function trackEntries(track: ParsedTrack): [string, unknown][] {
  return Object.entries(track)
    .filter(
      ([key]) => !["common", "native", ...deprecatedCodecKeys].includes(key),
    )
    .map(([key, value]) => [
      key,
      key === "type" ? trackType(track.type) : value,
    ]);
}
/** Properties of the file, without those shown elsewhere: tracks, and chapters as a common tag. */
export function formatEntries(format: IFormat): [string, unknown][] {
  return Object.entries(format).filter(
    ([key]) =>
      !["trackInfo", "chapters", "codec", ...deprecatedCodecKeys].includes(key),
  );
}
/** Whether a property holds a codec object: of the file, or of a track. */
export function isCodec(key: string, value: unknown): value is ICodec {
  return (
    ["codec", "audioCodec", "videoCodec"].includes(key) &&
    typeof value === "object" &&
    value !== null
  );
}
/** Container and codec names, naming a format such as FLAC only once. */
export function formatNames(format: IFormat): string[] {
  const names = [
    format.container || "Audio",
    getCodecDisplayName(format.audioCodec),
    getCodecDisplayName(format.videoCodec),
  ].filter((name) => name !== undefined);
  return [...new Set(names)];
}
/** Chapter start, and end when known; timestamps are in units of `timeScale`. */
export function chapterTime({ start, end, timeScale = 1 }: IChapter): string {
  const from = duration(start / timeScale);
  return end === undefined ? from : `${from} – ${duration(end / timeScale)}`;
}
export function chapterTitle(chapter: IChapter): string {
  return chapter.title || "Untitled chapter";
}
/** Only link absolute web addresses: tags are untrusted, and may hold any text. */
export function webUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value.trim())) return;
  try {
    // URL.canParse is missing in some browsers the build targets.
    new URL(value.trim());
    return value.trim();
  } catch {
    return;
  }
}
const mappingPage = "https://borewit.github.io/music-metadata/doc/mapping/";
/** Common fields which music-metadata composes, instead of mapping a native tag to them. */
const unmappedKeys = ["chapters", "customTags", "urls"];
const mappedTagTypes = [
  "ID3v1",
  "ID3v2.2",
  "ID3v2.3",
  "ID3v2.4",
  "iTunes",
  "vorbis",
  "APEv2",
  "asf",
  "exif",
  "matroska",
  "AIFF",
  "CAF",
];
/** The music-metadata table which lists the native tags of each common tag. */
export function mappingUrl(): string {
  return mappingPage;
}
export function commonMappingUrl(key: string): string | undefined {
  return unmappedKeys.includes(key)
    ? undefined
    : `${mappingPage}#${encodeURIComponent(key)}`;
}
export function nativeMappingUrl(tagType: string): string | undefined {
  return mappedTagTypes.includes(tagType)
    ? `${mappingPage}?formats=${encodeURIComponent(tagType)}`
    : undefined;
}
export type LyricLine = { text: string; /** In seconds */ start?: number };
/** Lines of lyrics, with the time of each line when synchronized. */
export function lyricLines(lyrics: ILyricsTag): LyricLine[] {
  const timed =
    lyrics.timeStampFormat === TimestampFormat.milliseconds &&
    lyrics.syncText.some(({ timestamp }) => timestamp !== undefined);
  if (!timed) {
    const text =
      lyrics.text ?? lyrics.syncText.map((line) => line.text).join("\n");
    return text.trim() ? text.split(/\r?\n/).map((text) => ({ text })) : [];
  }
  // Joins words or syllables which have a time of their own to lines.
  const lrc = lyricsToLrc(lyrics);
  return ((lrc && lrcToLyrics(lrc)) || lyrics).syncText.map(
    ({ text, timestamp }) => ({
      text: text.trim(),
      start: timestamp === undefined ? undefined : timestamp / 1000,
    }),
  );
}
export function label(key: string): string {
  return (
    labels[key] ??
    key
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_:]/g, " ")
      .replace(/^./, (c) => c.toUpperCase())
  );
}
export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), 3);
  return `${(n / 1024 ** i).toFixed(1)} ${["B", "KB", "MB", "GB"][i]}`;
}
export function duration(n?: number): string {
  if (n === undefined || !Number.isFinite(n)) return "—";
  const s = Math.floor(n);
  return s >= 3600
    ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
    : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** Properties of an object, or the items of a map such as the frames of an ID3v2 chapter. */
export function properties(value: object): [string, unknown][] {
  return value instanceof Map
    ? Array.from(value, ([key, item]) => [String(key), item])
    : Object.entries(value);
}
export function display(value: unknown, key = ""): string {
  if (value === null || value === undefined) return "—";
  if (value instanceof Uint8Array)
    return `${bytes(value.byteLength)} of binary data`;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (key === "duration" || key === "containerDuration")
      return `${duration(value)} (${Number(value.toFixed(3))} seconds)`;
    if (key === "bitrate" || key === "overallBitrate")
      return `${Math.round(value / 1000)} kbps`;
    if (
      ["sampleRate", "samplingFrequency", "outputSamplingFrequency"].includes(
        key,
      )
    )
      return `${value / 1000} kHz`;
    if (key === "bitsPerSample" || key === "bitDepth") return `${value}-bit`;
    if (key === "frameRate") return `${value} fps`;
    if (key === "rotation") return `${value}° clockwise`;
    return String(value);
  }
  if (Array.isArray(value))
    return value.map((v) => display(v, key)).join(" · ");
  if (typeof value === "object") {
    if (key === "timeBase" && "numerator" in value && "denominator" in value)
      return `${value.numerator}/${value.denominator} seconds per tick`;
    if (key === "chapters") {
      const chapter = value as IChapter;
      return [
        chapterTime(chapter),
        chapterTitle(chapter),
        chapter.url?.description,
        chapter.url?.url,
      ]
        .filter(Boolean)
        .join(" ");
    }
    if (key === "customTags" && "name" in value && "value" in value)
      return `${value.name}: ${value.value}`;
    const lines = properties(value).map(
      ([k, v]) => `${label(k)}: ${display(v, k)}`,
    );
    if (isCodec(key, value))
      lines.unshift(getCodecDisplayName(value) ?? "Unknown");
    return lines.join("\n");
  }
  return String(value);
}
export function json(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, v) =>
      v instanceof Uint8Array
        ? { type: "Uint8Array", data: Array.from(v) }
        : v instanceof Map
          ? Object.fromEntries(v)
          : typeof v === "bigint"
            ? String(v)
            : v,
    2,
  );
}
