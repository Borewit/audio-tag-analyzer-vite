import type { ICommonTagsResult } from "music-metadata";

const commonFields: Record<string, string> = {
  mbRecordingId: "recordingid",
  mbReleaseTrackId: "trackid",
  mbReleaseId: "albumid",
  mbArtistId: "artistid",
  mbAlbumArtistId: "albumartistid",
  mbReleaseGroupId: "releasegroupid",
  mbWorkId: "workid",
  mbDiscId: "discid",
};

const entities: Record<string, string> = {
  recordingid: "recording",
  trackid: "track",
  albumid: "release",
  artistid: "artist",
  albumartistid: "artist",
  releasegroupid: "release-group",
  workid: "work",
  discid: "cdtoc",
};

// Native TRACKID contains a recording ID; RELEASETRACKID contains the release track ID.
export function musicBrainzUrl(
  name: string,
  value: unknown,
  native = false,
): string | undefined {
  if (typeof value !== "string") return;
  const key = native
    ? name
        .replace(/^(TXXX:|----:com\.apple\.iTunes:)/i, "")
        .replace(/[ _/]/g, "")
        .toLowerCase()
    : "";
  if (native && !key.startsWith("musicbrainz")) return;
  let field = native ? key.slice("musicbrainz".length) : commonFields[name];
  if (native && field === "trackid") field = "recordingid";
  else if (native && field === "releasetrackid") field = "trackid";
  const entity = entities[field];
  const id = value.trim();
  const valid =
    field === "discid"
      ? /^[A-Za-z0-9._]{27}-$/.test(id)
      : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id,
        );
  if (typeof entity === "string" && valid)
    return `https://musicbrainz.org/${entity}/${id}`;
}

export function commonMusicBrainzUrl(
  name: string,
  common: ICommonTagsResult,
  index = 0,
): string | undefined {
  if (name === "title") {
    return (
      musicBrainzUrl("mbRecordingId", common.mbRecordingId) ?? musicBrainzUrl("mbReleaseTrackId", common.mbReleaseTrackId)
    );
  }
  if (name === "album") {
    return (
      musicBrainzUrl("mbReleaseId", common.mbReleaseId) ??
      musicBrainzUrl("mbReleaseGroupId", common.mbReleaseGroupId)
    );
  }
  if (name === "work")
    return musicBrainzUrl("mbWorkId", common.mbWorkId);
  const albumArtist = name === "albumArtist" || name === "albumArtists";
  if (!albumArtist && name !== "artist" && name !== "artists") return;
  const ids = albumArtist ? common.mbAlbumArtistId : common.mbArtistId;
  const names = common[name];
  // Only pair names and IDs when they align. A combined artist credit can
  // represent several artists and must not link to just the first one.
  if (!ids || ids.length !== (Array.isArray(names) ? names.length : 1)) return;
  return musicBrainzUrl("mbArtistId", ids[index]);
}
