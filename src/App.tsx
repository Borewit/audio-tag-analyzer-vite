import { useEffect, useRef, useState, type RefObject } from "react";
import { getArtist, getCodecDisplayName, selectCover } from "music-metadata";
import type {
  IChapter,
  ICommonTagsResult,
  IPicture,
  IUrlTag,
} from "music-metadata";
import {
  AudioLines,
  ArrowRight,
  ArrowUpRight,
  Upload,
  Plus,
  X,
  FileAudio,
  ShieldCheck,
  Search,
  Download,
  Music2,
  Check,
  AlertTriangle,
  Play,
} from "lucide-react";
import {
  bytes,
  chapterTime,
  chapterTitle,
  commonMappingUrl,
  display,
  duration,
  formatEntries,
  formatNames,
  isCodec,
  json,
  label,
  nativeMappingUrl,
  properties,
  trackEntries,
  toLrc,
  trackType,
  preferredLyrics,
  webUrl,
  type LyricLine,
  type ParsedMetadata,
} from "./metadata";
import { commonMusicBrainzUrl, musicBrainzUrl } from "./musicbrainz";
import { Player } from "./Player";
import { useCurrentIndex } from "./playback";
import { libraryUrl, UsePage } from "./UsePage";

type Entry = {
  id: string;
  file: File;
  metadata?: ParsedMetadata;
  /** Parsing time in milliseconds */
  elapsed?: number;
  error?: string;
};
type Section = "overview" | "common" | "format" | "artwork" | "native" | "json";
const sections = [
  { id: "overview", title: "Overview" },
  { id: "common", title: "Common tags" },
  { id: "format", title: "Media details" },
  { id: "artwork", title: "Artwork" },
  { id: "native", title: "Native tags" },
  { id: "json", title: "Raw JSON" },
] as const;
const demoTrackUrl = new URL("./assets/demo-track.mp3", import.meta.url).href;
const overviewKeys: (keyof ICommonTagsResult)[] = [
  "title",
  "artist",
  "album",
  "albumArtist",
  "composers",
  "genres",
  "bpm",
  "key",
  "year",
  "date",
  "trackNumber",
  "trackTotal",
  "discNumber",
  "discTotal",
  "isrcs",
  "replayGainTrackGain",
  "mbRecordingId",
];
function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
function Artwork({
  picture,
  large = false,
}: {
  picture?: IPicture;
  large?: boolean;
}) {
  const [blob, setBlob] = useState<Blob>();
  useEffect(() => {
    setBlob(
      picture
        ? new Blob([new Uint8Array(picture.data)], { type: picture.format })
        : undefined,
    );
  }, [picture]);
  const url = useObjectUrl(blob);
  return (
    <div className={`cover ${large ? "large" : ""}`}>
      {url ? (
        <img src={url} alt={picture?.description || "Embedded album artwork"} />
      ) : (
        <Music2 size={large ? 44 : 22} strokeWidth={1.4} />
      )}
    </div>
  );
}
function saveFile(text: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Downloads lyrics under the name of the song, where players look for them. */
function LyricsExport({
  lines,
  fileName,
}: {
  lines: LyricLine[];
  fileName: string;
}) {
  const name = fileName.replace(/\.[^.]+$/, "");
  const lrc = toLrc(lines);
  const words = lines.some((line) => line.words) && toLrc(lines, true);
  const files = [
    lrc && { label: "LRC", text: lrc, extension: "lrc" },
    words && { label: "LRC with word times", text: words, extension: "lrc" },
    !lrc && {
      label: "Text",
      text: lines.map(({ text }) => text).join("\n"),
      extension: "txt",
    },
  ].filter((file) => !!file);
  return (
    <div className="lyrics-export">
      {files.map(({ label, text, extension }) => (
        <button
          className="text-link"
          key={label}
          aria-label={`Export lyrics as ${label}`}
          onClick={() =>
            saveFile(
              `${text.trimEnd()}\n`,
              "text/plain;charset=utf-8",
              `${name}.${extension}`,
            )
          }
        >
          <Download size={17} /> {label}
        </button>
      ))}
    </div>
  );
}
/** Chapters and lyrics next to each other: select one to listen from there. */
function Timeline({
  chapters = [],
  lines,
  fileName,
  audio,
}: {
  chapters?: IChapter[];
  lines: LyricLine[];
  fileName: string;
  audio: RefObject<HTMLMediaElement | null>;
}) {
  function listenFrom(start: number) {
    if (!audio.current) return;
    audio.current.currentTime = start;
    // Rejected when the browser cannot play the file, which the player reports.
    audio.current.play().catch(() => {});
  }
  const starts = chapters.map(({ start, timeScale = 1 }) => start / timeScale);
  const chapter = useCurrentIndex(starts, audio);
  const line = useCurrentIndex(
    lines.map(({ start }) => start),
    audio,
  );
  const lyricsList = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Scrolls the list only, and not the page.
    const list = lyricsList.current;
    const item = list?.children[line];
    if (list && item instanceof HTMLElement)
      list.scrollTop =
        item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
  }, [line]);
  if (!chapters.length && !lines.length) return null;
  return (
    <div className="timeline">
      {chapters.length > 0 && (
        <section>
          <h4>Chapters</h4>
          <ol>
            {chapters.map((item, i) => (
              <li key={i}>
                <button
                  aria-current={i === chapter ? "true" : undefined}
                  onClick={() => listenFrom(starts[i])}
                >
                  <time>{duration(starts[i])}</time>
                  {chapterTitle(item)}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {lines.length > 0 && (
        <section>
          <div className="lyrics-heading">
            <h4>Lyrics</h4>
            <LyricsExport lines={lines} fileName={fileName} />
          </div>
          <ol ref={lyricsList}>
            {lines.map(({ text, start }, i) => (
              <li key={i}>
                {start === undefined ? (
                  <p>{text}</p>
                ) : (
                  <button
                    aria-current={i === line ? "true" : undefined}
                    onClick={() => listenFrom(start)}
                  >
                    <time>{duration(start)}</time>
                    {text}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
function WebLink({ value }: { value: string }) {
  const url = webUrl(value);
  return url ? (
    <a
      className="musicbrainz-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {value}
    </a>
  ) : (
    <span>{value}</span>
  );
}
function Chapter({ chapter }: { chapter: IChapter }) {
  return (
    <div className="chapter">
      {chapter.image && <Artwork picture={chapter.image} />}
      <div>
        <span className="muted">{chapterTime(chapter)}</span>{" "}
        {chapterTitle(chapter)}
        {chapter.url && (
          <div>
            {chapter.url.description && (
              <span className="muted">{chapter.url.description}: </span>
            )}
            <WebLink value={chapter.url.url} />
          </div>
        )}
      </div>
    </div>
  );
}
function Value({
  value,
  name,
  common,
  native = false,
  index = 0,
}: {
  value: unknown;
  name: string;
  common?: ICommonTagsResult;
  native?: boolean;
  index?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  if (value instanceof Uint8Array)
    return (
      <details onToggle={(e) => setExpanded(e.currentTarget.open)}>
        <summary>{bytes(value.length)} of binary data</summary>
        <pre>
          {expanded
            ? Array.from(value, (v) => v.toString(16).padStart(2, "0")).join(
                " ",
              )
            : null}
        </pre>
      </details>
    );
  if (Array.isArray(value))
    return (
      <div className="values">
        {value.map((v, i) => (
          <Value
            key={i}
            value={v}
            name={name}
            common={common}
            native={native}
            index={i}
          />
        ))}
      </div>
    );
  if (name === "sphericalXml" && typeof value === "string")
    return (
      <details>
        <summary>{value.length} characters of XML</summary>
        <pre>{value}</pre>
      </details>
    );
  if (name === "timeBase") return <span>{display(value, name)}</span>;
  if (common && name === "chapters")
    return <Chapter chapter={value as IChapter} />;
  if (common && name === "customTags")
    return <span>{display(value, name)}</span>;
  if (common && name === "urls") {
    const link = value as IUrlTag;
    return (
      <div>
        <span className="muted">{link.description || label(link.type)}: </span>
        <WebLink value={link.url} />
      </div>
    );
  }
  if (!native && isCodec(name, value))
    return (
      <div>
        {getCodecDisplayName(value) ?? "Unknown"}
        <div className="nested">
          {Object.entries(value).map(([key, v]) => (
            <div key={key}>
              <span className="muted">{label(key)}: </span>
              <Value value={v} name={key} />
            </div>
          ))}
        </div>
      </div>
    );
  if (value && typeof value === "object")
    return (
      <div className="nested">
        {properties(value).map(([key, v]) => (
          <div key={key}>
            <span className="muted">{label(key)}: </span>
            {native &&
            name === "UFID" &&
            key === "identifier" &&
            "owner_identifier" in value &&
            (value.owner_identifier === "http://musicbrainz.org" ||
              value.owner_identifier === "https://musicbrainz.org") &&
            v instanceof Uint8Array &&
            musicBrainzUrl("mbRecordingId", new TextDecoder().decode(v)) ? (
              <Value value={new TextDecoder().decode(v)} name="mbRecordingId" />
            ) : (
              <Value value={v} name={key} />
            )}
          </div>
        ))}
      </div>
    );
  if (
    common &&
    ["website", "license", "podcastUrl"].includes(name) &&
    typeof value === "string"
  )
    return <WebLink value={value} />;
  const idUrl = musicBrainzUrl(name, value, native);
  const url = idUrl ?? (common && commonMusicBrainzUrl(name, common, index));
  return (
    <span>
      {url ? (
        <a
          className="musicbrainz-link"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title="View on MusicBrainz (opens in a new tab)"
        >
          {idUrl ?? display(value, name)}
        </a>
      ) : (
        display(value, name)
      )}
    </span>
  );
}
/** Property name, which for a common tag links to the native tags it is read from. */
function FieldName({ name, link }: { name: string; link: boolean }) {
  const url = link ? commonMappingUrl(name) : undefined;
  return (
    <code>
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title={`Native tags which map to ${name} (opens in a new tab)`}
        >
          {name}
        </a>
      ) : (
        name
      )}
    </code>
  );
}
function TagTable({
  entries,
  query = "",
  native = false,
  common,
}: {
  entries: [string, unknown][];
  query?: string;
  native?: boolean;
  common?: ICommonTagsResult;
}) {
  const filtered = entries.filter(([key, value]) =>
    `${key} ${label(key)} ${display(value, key)}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return filtered.length ? (
    <div className={native ? "native-tags" : undefined}>
      {filtered.map(([key, value], index) => (
        <div className="tag-row" key={`${key}-${index}`}>
          <div>
            <span className="tag-label">{native ? key : label(key)}</span>
            {!native && <FieldName name={key} link={common !== undefined} />}
          </div>
          <div className="tag-value">
            <Value value={value} name={key} common={common} native={native} />
          </div>
        </div>
      ))}
    </div>
  ) : (
    <p className="empty-inline">
      {query ? "No tags match your search." : "No tags found in this section."}
    </p>
  );
}
function plural(count: number, name: string): string {
  return `${count} ${name}${count === 1 ? "" : "s"}`;
}
function Detail({ entry }: { entry: Entry }) {
  const [section, setSection] = useState<Section>("overview");
  const [query, setQuery] = useState("");
  const audio = useRef<HTMLMediaElement>(null);
  const fileUrl = useObjectUrl(entry.file);
  const metadata = entry.metadata;
  if (entry.error)
    return (
      <div className="error-state">
        <AlertTriangle size={36} />
        <h2>We couldn’t read this file</h2>
        <p>{entry.file.name}</p>
        <p>{entry.error}</p>
        <p>
          Try another audio file. A damaged or unsupported file may not contain
          readable metadata.
        </p>
      </div>
    );
  if (!metadata)
    return (
      <div className="reading">
        <div className="spinner" />
        <h2>Reading your audio file…</h2>
        <p>Extracting tags, artwork, and audio details locally.</p>
      </div>
    );
  const { common, format, native, quality, tracks } = metadata;
  const artist = getArtist(common);
  const lines = preferredLyrics(common.lyrics, metadata.native);
  const commonEntries = Object.entries(common);
  const nativeCount = Object.values(native).reduce(
    (total, tags) => total + tags.length,
    0,
  );
  const pictureCount = common.picture?.length ?? 0;
  const counts: Partial<Record<Section, number>> = {
    common: commonEntries.length,
    format: tracks.length,
    artwork: pictureCount,
    native: nativeCount,
  };
  const found = [
    plural(commonEntries.length, "common tag"),
    plural(nativeCount, "native tag"),
    pictureCount && plural(pictureCount, "picture"),
    common.chapters?.length && plural(common.chapters.length, "chapter"),
    tracks.length && plural(tracks.length, "track"),
  ].filter(Boolean);
  const foundText = `${found.slice(0, -1).join(", ")} and ${found.at(-1)}`;
  function download() {
    saveFile(
      json(metadata),
      "application/json",
      `${entry.file.name}.metadata.json`,
    );
  }
  return (
    <>
      <div className="track-header">
        <Artwork picture={selectCover(common.picture) ?? undefined} large />
        <div className="track-heading">
          <h2>
            {common.title ? (
              <Value value={common.title} name="title" common={common} />
            ) : (
              entry.file.name
            )}
          </h2>
          <p>
            {artist ? (
              <Value
                value={artist}
                name="artist"
                // A credit joined from several artists must not link to one of them.
                common={artist === common.artist ? common : undefined}
              />
            ) : (
              "Unknown artist"
            )}
            <span className="dot">·</span>
            {common.album ? (
              <Value value={common.album} name="album" common={common} />
            ) : (
              "Unknown album"
            )}
          </p>
          <div className="chips">
            {formatNames(format).map((name) => (
              <span key={name}>{name}</span>
            ))}
            {format.lossless !== undefined && (
              <span>{format.lossless ? "Lossless" : "Lossy"}</span>
            )}
            <span>{bytes(entry.file.size)}</span>
          </div>
        </div>
        <button
          className="secondary export"
          aria-label="Export metadata as JSON"
          onClick={download}
        >
          <Download size={18} />
          <span>Export JSON</span>
        </button>
      </div>
      <p className="receipt">
        <Check size={19} aria-hidden="true" />
        <span>
          <strong>music-metadata</strong> found {foundText}
          {entry.elapsed !== undefined &&
            ` in ${Math.max(1, Math.round(entry.elapsed))} ms`}
          .
        </span>
        <a className="text-link" href="#/use">
          Use it in your app <ArrowRight size={17} />
        </a>
      </p>
      <Player
        url={fileUrl}
        name={entry.file.name}
        hasVideo={format.hasVideo === true}
        media={audio}
        lyrics={lines}
      />
      <nav className="tabs" aria-label="Metadata sections">
        {sections.map(({ id, title }) => (
          <button
            key={id}
            aria-current={section === id ? "page" : undefined}
            onClick={() => {
              setSection(id);
              setQuery("");
            }}
          >
            {title}
            {counts[id] !== undefined && (
              <small aria-hidden="true">{counts[id]}</small>
            )}
          </button>
        ))}
      </nav>
      <div className="section-content">
        <div className="section-heading">
          <div>
            <h3>{sections.find((s) => s.id === section)?.title}</h3>
            <p>
              {section === "overview"
                ? "The essentials, at a glance."
                : section === "common"
                  ? "The same names for every audio format. Select a name to see the native tags behind it."
                  : section === "native"
                    ? "Original tags, exactly as stored in the file."
                    : section === "format"
                      ? "The container, and each audio, video, or other track inside it."
                      : section === "artwork"
                        ? "Images embedded in your audio file."
                        : "The complete music-metadata result."}
            </p>
          </div>
          {["common", "format", "native"].includes(section) && (
            <label className="search">
              <Search size={16} />
              <input
                aria-label="Search tags"
                placeholder="Search tags…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          )}
        </div>
        {section === "overview" && (
          <>
            <div className="stats">
              {[
                ["Duration", duration(format.duration)],
                [
                  "Bitrate",
                  format.bitrate
                    ? `${Math.round(format.bitrate / 1000)} kbps`
                    : "—",
                ],
                [
                  "Sample rate",
                  format.sampleRate ? `${format.sampleRate / 1000} kHz` : "—",
                ],
                [
                  "Channels",
                  format.numberOfChannels === 2
                    ? "Stereo"
                    : format.numberOfChannels === 1
                      ? "Mono"
                      : (format.numberOfChannels ?? "—"),
                ],
              ].map(([key, value]) => (
                <div key={key}>
                  <span>{key}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <div className="tag-row">
              <span className="tag-label">Tag headers</span>
              <div className="tag-value">
                {format.tagTypes.join(", ") || "None detected"}
              </div>
            </div>
            <Timeline
              chapters={common.chapters}
              lines={lines}
              fileName={entry.file.name}
              audio={audio}
            />
            <div className="subheading">
              <h4>Track information</h4>
              <button
                className="text-link"
                onClick={() => setSection("common")}
              >
                View all common tags <ArrowRight size={17} />
              </button>
            </div>
            <TagTable
              common={common}
              entries={overviewKeys
                .filter((key) => common[key] !== undefined)
                .map((key) => [key, common[key]])}
            />
            {quality.warnings.length > 0 && (
              <div className="warnings">
                <AlertTriangle size={20} />
                <details>
                  <summary>
                    {plural(quality.warnings.length, "parser warning")}
                  </summary>
                  {quality.warnings.map((w, i) => (
                    <p key={i}>{w.message}</p>
                  ))}
                </details>
              </div>
            )}
            <details className="file-details">
              <summary>File information</summary>
              <TagTable
                entries={[
                  ["name", entry.file.name],
                  ["size", bytes(entry.file.size)],
                  ["type", entry.file.type || "Not supplied"],
                  [
                    "lastModified",
                    new Date(entry.file.lastModified).toLocaleString(),
                  ],
                ]}
              />
            </details>
          </>
        )}
        {section === "common" && (
          <TagTable entries={commonEntries} query={query} common={common} />
        )}
        {section === "format" && (
          <>
            <TagTable entries={formatEntries(format)} query={query} />
            {tracks.map((track, index) => (
              <section className="native-group" key={index}>
                <h4>
                  {trackType(track.type)} track {index + 1}
                </h4>
                <TagTable entries={trackEntries(track)} query={query} />
                {Object.keys(track.common).length > 0 && (
                  <>
                    <h5>Track tags</h5>
                    <TagTable
                      entries={Object.entries(track.common)}
                      query={query}
                      common={track.common}
                    />
                  </>
                )}
                {Object.entries(track.native).map(([type, tags]) => (
                  <div key={type}>
                    <h5>Native track tags ({type})</h5>
                    <TagTable
                      entries={tags.map((t) => [t.id, t.value])}
                      query={query}
                      native
                    />
                  </div>
                ))}
              </section>
            ))}
          </>
        )}
        {section === "native" &&
          (Object.keys(native).length ? (
            Object.entries(native).map(([type, tags]) => (
              <section className="native-group" key={type}>
                <h4>
                  {type}
                  <span className="count">{tags.length}</span>
                  {nativeMappingUrl(type) && (
                    <a
                      className="text-link"
                      href={nativeMappingUrl(type)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      How {type} maps to common tags <ArrowUpRight size={17} />
                    </a>
                  )}
                </h4>
                <TagTable
                  entries={tags.map((t) => [t.id, t.value])}
                  query={query}
                  native
                />
              </section>
            ))
          ) : (
            <p className="empty-inline">This file contains no native tags.</p>
          ))}
        {section === "artwork" &&
          (common.picture?.length ? (
            <div className="artwork-grid">
              {common.picture.map((picture, i) => (
                <div className="artwork-card" key={i}>
                  <Artwork picture={picture} large />
                  <h4>{picture.type || `Artwork ${i + 1}`}</h4>
                  <p>{picture.description || "No description"}</p>
                  <small>
                    {picture.format} · {bytes(picture.data.length)}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-inline">No embedded artwork was found.</p>
          ))}
        {section === "json" && (
          <>
            <p className="muted">
              Binary data is included as byte arrays in the export.
            </p>
            <button className="secondary" onClick={download}>
              <Download size={16} />
              Download complete JSON
            </button>
            <pre className="json-view">
              {JSON.stringify(
                metadata,
                (_key, v) =>
                  v instanceof Uint8Array
                    ? `[${v.length} bytes — included in export]`
                    : v instanceof Map
                      ? Object.fromEntries(v)
                      : typeof v === "bigint"
                        ? String(v)
                        : v,
                2,
              )}
            </pre>
          </>
        )}
      </div>
    </>
  );
}
type Page = "analyze" | "use";
function pageOf(hash: string): Page | undefined {
  if (hash === "#/use") return "use";
  if (["", "#", "#/"].includes(hash)) return "analyze";
}
export default function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [demo, setDemo] = useState<"idle" | "loading" | "failed">("idle");
  const [page, setPage] = useState<Page>(
    () => pageOf(location.hash) ?? "analyze",
  );
  useEffect(() => {
    // Other fragments, such as that of the skip link, stay on the page.
    const update = () => setPage((current) => pageOf(location.hash) ?? current);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const dragDepth = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const workers = useRef(new Map<string, Worker>());
  const queue = useRef<Entry[]>([]);
  useEffect(
    () => () => {
      workers.current.forEach((w) => w.terminate());
      workers.current.clear();
      queue.current = [];
    },
    [],
  );
  function addFiles(files: FileList | File[]) {
    const added = Array.from(files).map((file) => ({
      file,
      id: crypto.randomUUID(),
    }));
    if (!added.length) return;
    setEntries((previous) => [...previous, ...added]);
    setSelected(added[0].id);
    if (page !== "analyze") location.hash = "#/";
    queue.current.push(...added);
    processQueue();
  }
  async function addDemo() {
    setDemo("loading");
    try {
      const response = await fetch(demoTrackUrl);
      if (!response.ok) throw new Error(`HTTP status ${response.status}`);
      const file = new File([await response.blob()], "demo-track.mp3", {
        type: "audio/mpeg",
      });
      setDemo("idle");
      addFiles([file]);
    } catch {
      setDemo("failed");
    }
  }
  function processQueue() {
    while (workers.current.size < 2 && queue.current.length) {
      const entry = queue.current.shift()!;
      const worker = new Worker(
        new URL("./parser.worker.ts", import.meta.url),
        { type: "module" },
      );
      workers.current.set(entry.id, worker);
      const finish = (result: {
        metadata?: ParsedMetadata;
        elapsed?: number;
        error?: string;
      }) => {
        setEntries((previous) =>
          previous.map((e) => (e.id === entry.id ? { ...e, ...result } : e)),
        );
        worker.terminate();
        workers.current.delete(entry.id);
        processQueue();
      };
      worker.onmessage = (event) => finish(event.data);
      worker.onerror = () =>
        finish({
          error:
            "The audio parser could not finish. Please try this file again.",
        });
      worker.postMessage({ file: entry.file });
    }
  }
  function remove(id: string) {
    queue.current = queue.current.filter((entry) => entry.id !== id);
    workers.current.get(id)?.terminate();
    workers.current.delete(id);
    processQueue();
    setEntries((previous) => previous.filter((e) => e.id !== id));
    if (selected === id) setSelected(entries.find((e) => e.id !== id)?.id);
  }
  const active = entries.find((e) => e.id === selected);
  return (
    <div
      className="app"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(e) => {
        dragDepth.current = 0;
        setDragging(false);
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        addFiles(e.dataTransfer.files);
      }}
    >
      <a className="skip-link" href="#main-content">
        Skip to analyzer
      </a>
      <header className="site-header">
        <a className="brand" href="#/">
          <span className="brand-icon">
            <AudioLines size={24} />
          </span>
          Audio Tag Analyzer
        </a>
        <nav aria-label="Project links">
          <a href="#/use" aria-current={page === "use" ? "page" : undefined}>
            Use it in your app
          </a>
          <a href={libraryUrl} target="_blank" rel="noopener noreferrer">
            music-metadata v{__MUSIC_METADATA_VERSION__}
            <ArrowUpRight size={17} />
          </a>
        </nav>
      </header>
      <input
        className="visually-hidden"
        ref={input}
        type="file"
        multiple
        aria-label="Choose audio files"
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <main id="main-content">
        {page === "use" ? (
          <UsePage file={active?.file} metadata={active?.metadata} />
        ) : entries.length === 0 ? (
          <div className="hero">
            <div className="hero-content">
              <div>
                <h1>Read every tag in your audio files</h1>
                <p className="lead">
                  Titles, cover art, chapters, lyrics, codecs, and the details
                  most players never show.
                </p>
              </div>
              <section
                className={`dropzone ${dragging ? "dragging" : ""}`}
                aria-label="Add audio files"
              >
                <Upload size={30} strokeWidth={1.7} aria-hidden="true" />
                <p className="drop-title">
                  {dragging
                    ? "Release to read the files"
                    : "Drop audio files here"}
                </p>
                <div className="drop-actions">
                  <button
                    className="primary"
                    onClick={() => input.current?.click()}
                  >
                    <Plus size={20} />
                    Choose files
                  </button>
                  <button
                    className="ghost"
                    disabled={demo === "loading"}
                    onClick={addDemo}
                  >
                    <Play size={18} />
                    Try a demo track
                  </button>
                </div>
                {demo === "failed" && (
                  <p role="alert">
                    The demo track could not be loaded. Check your connection,
                    or choose a file of your own.
                  </p>
                )}
                <p className="privacy-note">
                  <ShieldCheck size={18} aria-hidden="true" />
                  Files are read in your browser and never uploaded
                </p>
              </section>
            </div>
          </div>
        ) : (
          <div className="workspace">
            <h1 className="visually-hidden">Audio Tag Analyzer</h1>
            <aside className="file-panel">
              <button
                className={`add-files ${dragging ? "dragging" : ""}`}
                onClick={() => input.current?.click()}
              >
                <Plus size={20} />
                {dragging ? "Release to add files" : "Add or drop files"}
              </button>
              <div className="file-panel-heading">
                <h2>
                  Your files <span className="count">{entries.length}</span>
                </h2>
                <button
                  className="text-link"
                  onClick={() => {
                    workers.current.forEach((w) => w.terminate());
                    workers.current.clear();
                    queue.current = [];
                    setEntries([]);
                    setSelected(undefined);
                  }}
                >
                  Clear all
                </button>
              </div>
              <div className="file-list">
                {entries.map((entry) => (
                  <div
                    className={`file-item ${entry.id === selected ? "selected" : ""}`}
                    key={entry.id}
                  >
                    <button
                      className="file-select"
                      aria-pressed={entry.id === selected}
                      onClick={() => setSelected(entry.id)}
                    >
                      <span className="file-icon">
                        {entry.error ? (
                          <AlertTriangle size={20} />
                        ) : entry.metadata ? (
                          <Check className="file-check" size={20} />
                        ) : (
                          <FileAudio size={20} />
                        )}
                      </span>
                      <span className="file-text">
                        <strong>
                          {entry.metadata?.common.title || entry.file.name}
                        </strong>
                        <small>
                          {entry.error
                            ? "Could not read file"
                            : !entry.metadata
                              ? "Reading…"
                              : `${entry.metadata.format.container || "Audio"}, ${bytes(entry.file.size)}`}
                        </small>
                      </span>
                    </button>
                    <button
                      className="remove-file"
                      aria-label={`Remove ${entry.file.name}`}
                      onClick={() => remove(entry.id)}
                    >
                      <X size={18} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="privacy-note">
                <ShieldCheck size={18} aria-hidden="true" />
                Files never leave your device
              </p>
            </aside>
            <section className="result-panel" aria-label="Audio analysis">
              {active && <Detail key={active.id} entry={active} />}
            </section>
          </div>
        )}
        <p className="visually-hidden" role="status">
          {active &&
            (active.error
              ? `Could not read ${active.file.name}`
              : active.metadata
                ? `Finished reading ${active.file.name}`
                : `Reading ${active.file.name}`)}
        </p>
      </main>
      <footer>
        <p>
          Powered by{" "}
          <a href={libraryUrl} target="_blank" rel="noopener noreferrer">
            music-metadata
          </a>
        </p>
        <nav aria-label="Source code">
          <a
            href="https://github.com/Borewit/audio-tag-analyzer-vite"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source of this site <ArrowUpRight size={17} />
          </a>
          <a
            href="https://github.com/sponsors/Borewit"
            target="_blank"
            rel="noopener noreferrer"
          >
            Sponsor music-metadata <ArrowUpRight size={17} />
          </a>
        </nav>
      </footer>
    </div>
  );
}
