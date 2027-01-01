import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Copy } from "lucide-react";
import { mappingUrl, type ParsedMetadata } from "./metadata";
import { snippet, snippetText, type Platform } from "./snippet";

export const libraryUrl = "https://github.com/Borewit/music-metadata";

function CopyButton({ text, name }: { text: string; name: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      // Not available on an insecure origin, or denied by the user.
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }
  return (
    <button className="copy" aria-label={`Copy ${name}`} onClick={copy}>
      {state === "copied" ? <Check size={17} /> : <Copy size={17} />}
      <span role="status">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Select the text to copy it"
            : "Copy"}
      </span>
    </button>
  );
}

const installCommand = "npm install music-metadata";
const links = [
  { title: "Documentation", url: `${libraryUrl}#readme` },
  { title: "Supported formats", url: `${libraryUrl}#supported-formats` },
  { title: "Tag mapping", url: mappingUrl() },
  { title: "Writing tags", url: `${libraryUrl}#writing-metadata` },
  { title: "npm", url: "https://www.npmjs.com/package/music-metadata" },
];

/** How to read a file with music-metadata: the selected one, when there is one. */
export function UsePage({
  file,
  metadata,
}: {
  file?: File;
  metadata?: ParsedMetadata;
}) {
  const [platform, setPlatform] = useState<Platform>("browser");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const lines = snippet(metadata, file?.name ?? "song.mp3", platform);
  return (
    <article className="use-page">
      <a className="text-link" href="#/">
        <ArrowLeft size={17} /> {file ? "Back to your files" : "Analyze a file"}
      </a>
      <h1 ref={heading} tabIndex={-1}>
        Use it in your app
      </h1>
      <p>
        This site reads your files with music-metadata.{" "}
        {metadata
          ? "Here is how to read the file you selected, with the values you get back."
          : "Here is how to do the same in your own code."}
      </p>
      <div className="install">
        <code>{installCommand}</code>
        <CopyButton text={installCommand} name="install command" />
      </div>
      <div className="code-block">
        <div className="code-bar">
          <div role="group" aria-label="Platform">
            {(["browser", "node"] as const).map((id) => (
              <button
                key={id}
                aria-pressed={platform === id}
                onClick={() => setPlatform(id)}
              >
                {id === "node" ? "Node.js" : "Browser"}
              </button>
            ))}
          </div>
          {/* A new button for each platform: the other example was not copied. */}
          <CopyButton key={platform} text={snippetText(lines)} name="code" />
        </div>
        <pre tabIndex={0} aria-label="Code example">
          <code>
            {lines.map(({ code, comment }, i) => (
              <span key={i}>
                {code}
                {comment && <em> {comment}</em>}
                {"\n"}
              </span>
            ))}
          </code>
        </pre>
      </div>
      <nav className="use-links" aria-label="music-metadata">
        {links.map(({ title, url }) => (
          <a
            className="text-link"
            key={title}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {title} <ArrowUpRight size={17} />
          </a>
        ))}
      </nav>
    </article>
  );
}
