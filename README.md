# Aura — music streaming (PC + Android phone + Android TV)
Dark liquid-glass UI, ambient mode (thumbnail one side, synced lyrics other side), family rooms, settings.
Music: Audius (open API, full tracks). Lyrics: LRCLIB. Add Spotify/YT Music in `P` inside `src/main.js`.

## Build on GitHub
1. Create a repo, upload everything in this folder (keep `.github/`), push to `main`.
2. Actions tab -> "Build all". Download artifacts: `pc-*` (exe/dmg/AppImage), `android-phone-tv-apk` (one APK for phone AND Android TV).

## Family rooms from anywhere
Deploy `server/server.js` (`npm i ws && node server/server.js`) on Render/Fly/any VPS.
In Settings set the server to `wss://your-host`. One person taps Create room, others Join with the code.

## Local
`npm i && npm run dev`  |  TV layout preview: add `?tv` to the URL.

## Features
Equalizer (5-band + presets), crossfade, offline downloads (stored on device), playlists, region picker on first launch.
