import { getCodecDisplayName } from "music-metadata";
import type { ParsedMetadata } from "./metadata";

export type Platform = "browser" | "node";
export type SnippetLine = { code: string; comment?: string };

const maxLength = 60;

/**
 * A value as a JavaScript literal, for use in a line comment.
 * Tags are untrusted: a line separator would end the comment, and turn the remainder into code.
 */
export function literal(value: unknown): string {
  const text = (JSON.stringify(value) ?? "undefined").replace(
    /[\u2028\u2029]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16)}`,
  );
  const characters = Array.from(text);
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength - 1).join("")}…`
    : text;
}

function snippetValues(
  { common, format, native, tracks }: ParsedMetadata,
  codec?: string,
): [string, unknown][] {
  return [
    ["common.title", common.title],
    ["common.artists", common.artists],
    ["common.album", common.album],
    ["common.genres", common.genres],
    ["common.picture?.length", common.picture?.length],
    ["common.chapters?.length", common.chapters?.length],
    ["common.mbRecordingId", common.mbRecordingId],
    ["getCodecDisplayName(format.audioCodec)", codec],
    ["format.duration", format.duration],
    ["format.sampleRate", format.sampleRate],
    ["format.lossless", format.lossless],
    ["Object.keys(native)", Object.keys(native)],
    ["tracks.length", tracks.length],
  ];
}
/** Code which reads the given file, with the values it returns when it has been parsed. */
export function snippet(
  metadata: ParsedMetadata | undefined,
  fileName: string,
  platform: Platform,
): SnippetLine[] {
  const codec = getCodecDisplayName(metadata?.format.audioCodec);
  const parse = platform === "node" ? "parseFile" : "parseBlob";
  const source =
    platform === "node"
      ? JSON.stringify(fileName).replace(
          /[\u2028\u2029]/g,
          (c) => `\\u${c.charCodeAt(0).toString(16)}`,
        )
      : "file";
  const values = metadata ? snippetValues(metadata, codec) : [];
  return [
    {
      code: `import { ${codec ? "getCodecDisplayName, " : ""}${parse} } from "music-metadata";`,
    },
    { code: "" },
    ...(platform === "browser"
      ? [
          {
            code: "const [file] = document.querySelector(\"input[type='file']\").files;",
          },
        ]
      : []),
    {
      code: `const { common, format, native, tracks } = await ${parse}(${source}, {`,
    },
    { code: "  duration: true," },
    { code: "  includeChapters: true," },
    { code: "});" },
    { code: "" },
    ...(metadata
      ? []
      : [{ code: "console.log(common, format, native, tracks);" }]),
    ...values
      .filter(([, value]) => value !== undefined)
      .map(([code, value]) => ({
        code: `${code};`,
        comment: `// ${literal(value)}`,
      })),
  ];
}
export function snippetText(lines: SnippetLine[]): string {
  return lines
    .map(({ code, comment }) => (comment ? `${code} ${comment}` : code))
    .join("\n");
}
