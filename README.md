# Audio Tag Analyzer

**[Open the live Audio Tag Analyzer](https://audio-tag-analyzer.netlify.app/)**

Audio Tag Analyzer demonstrates the capabilities of [music-metadata](https://github.com/Borewit/music-metadata). It lets you view the metadata stored in your audio files, including song titles, artists, albums, cover art, and audio format details.

Everything runs in your browser. Your files stay on your device and are never uploaded anywhere. No account is needed.

![Audio Tag Analyzer playing a track, with a spectrum of the notes and lyrics which light up word by word](docs/images/audio-tag-analyzer.png)

## How to use it

1. [Open the live app](https://audio-tag-analyzer.netlify.app/).
2. Select audio files or drag and drop them anywhere on the page. No file at hand? Try the demo track.
3. Choose a file to explore its metadata and cover art.

The Common tags tab uses the property names of music-metadata, and includes chapters, custom tags, and web links when available. You can search metadata by name or value, follow [MusicBrainz](https://musicbrainz.org/) links when available, and download the metadata as a JSON file. You can also play files supported by your browser: videos are shown, and for audio a spectrum shows which notes sound, with the same width for each octave.

The Media details tab shows audio properties, complete media duration and overall file bitrate when available, the audio and video codec, and individual tracks with their IDs, names, codecs, languages, enabled/default/forced flags, timing, and audio or video properties. For MP4 tracks, the time base shows how many seconds each timestamp tick represents when available. Codecs have a readable name such as “AAC LC” or “H.265/HEVC”, together with their FFmpeg name, container code, profile, and bitrate mode when known. Tags which belong to an individual track, such as its title and comment, are listed with that track. Supported formats include MP3, FLAC, M4A, Ogg, WAV, AIFF, CAF (Apple Core Audio Format), and AMR. The header artwork uses the front cover when one is available.

The Overview tab lists chapters and lyrics: select one to listen from there. Synchronized lyrics are also shown live in the player, word by word when the file has the time of each word. You can export them as an LRC file. Common tag names link to the [tag mapping](https://borewit.github.io/music-metadata/doc/mapping/) of music-metadata, which shows the native tags behind them.

The [Use it in your app](https://audio-tag-analyzer.netlify.app/#/use) page shows how to read the selected file with music-metadata, in the browser or in Node.js, together with the values you get back.

## Run locally

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

The demo track is synthesized, and tagged by music-metadata itself. To create it again, with ffmpeg and a Chromium browser installed:

```sh
CHROMIUM_PATH=/usr/bin/google-chrome node scripts/make-demo-track.mjs
```

## License

This project is licensed under the [MIT License](LICENSE). Feel free to use, modify, and distribute as needed.
