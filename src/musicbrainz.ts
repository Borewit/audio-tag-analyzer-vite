import type { ICommonTagsResult } from "music-metadata";

// Native TRACKID tags contain a recording ID; RELEASETRACKID contains the release track ID.
const nativeEntities: Record<string, string> = {
  trackid: "recording",
  recordingid: "recording",
  releasetrackid: "track",
  albumid: "release",
  artistid: "artist",
  albumartistid: "artist",
  releasegroupid: "release-group",
  workid: "work",
  discid: "cdtoc",
};

const commonEntities: Record<string, string> = {
  mbRecordingId: "recording",
  mbReleaseTrackId: "track",
  mbReleaseId: "release",
  mbOriginalReleaseId: "release",
  mbArtistId: "artist",
  mbAlbumArtistId: "artist",
  mbOriginalArtistId: "artist",
  mbComposerId: "artist",
  mbReleaseGroupId: "release-group",
  mbWorkId: "work",
  mbDiscId: "cdtoc",
};

function nativeEntity(name: string): string | undefined {
  const key = name
    .replace(/^(TXXX:|----:com\.apple\.iTunes:)/i, "")
    .replace(/[ _/]/g, "")
    .toLowerCase();
  if (!key.startsWith("musicbrainz")) return;
  const field = key.slice("musicbrainz".length);
  return Object.hasOwn(nativeEntities, field)
    ? nativeEntities[field]
    : undefined;
}

export function musicBrainzUrl(
  name: string,
  value: unknown,
  native = false,
): string | undefined {
  if (typeof value !== "string") return;
  const entity = native
    ? nativeEntity(name)
    : Object.hasOwn(commonEntities, name)
      ? commonEntities[name]
      : undefined;
  if (!entity) return;
  const id = value.trim();
  const valid =
    entity === "cdtoc"
      ? /^[A-Za-z0-9._]{27}-$/.test(id)
      : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id,
        );
  if (valid) return `https://musicbrainz.org/${entity}/${id}`;
}

export function commonMusicBrainzUrl(
  name: string,
  common: ICommonTagsResult,
  index = 0,
): string | undefined {
  if (name === "title") {
    return (
      musicBrainzUrl("mbRecordingId", common.mbRecordingId) ??
      musicBrainzUrl("mbReleaseTrackId", common.mbReleaseTrackId)
    );
  }
  if (name === "album") {
    return (
      musicBrainzUrl("mbReleaseId", common.mbReleaseId) ??
      musicBrainzUrl("mbReleaseGroupId", common.mbReleaseGroupId)
    );
  }
  if (name === "work") return musicBrainzUrl("mbWorkId", common.mbWorkId);
  const albumArtist = name === "albumArtist" || name === "albumArtists";
  if (!albumArtist && name !== "artist" && name !== "artists") return;
  const ids = albumArtist ? common.mbAlbumArtistId : common.mbArtistId;
  const names = common[name];
  // Only pair names and IDs when they align. A combined artist credit can
  // represent several artists and must not link to just the first one.
  if (!ids || ids.length !== (Array.isArray(names) ? names.length : 1)) return;
  return musicBrainzUrl("mbArtistId", ids[index]);
}
