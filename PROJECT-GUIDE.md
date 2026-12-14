# SyncPair — Project Guide

## 1. Product at a glance
SyncPair is a mobile-first, self-hosted listening space for two paired people. It combines a shared music library, synchronized listening sessions, partner presence, and couple activities. It does not require Spotify for uploaded local audio; external-player links are supported where an embeddable provider is available.

## 2. App navigation

| Area | What belongs here |
| --- | --- |
| Home | Partner profile/status, shared clock and next-meeting countdown, main player, shared queue, recently played |
| Library | Upload, search and sort shared audio; send a song suggestion from another player |
| Playlists | Shared favorites and playlists |
| Together | Daily question, shared memories, love letters, mood/history and affection reactions |
| Style | Theme presets/custom colors, room name/anniversary, local sync-delay tuning, account/recovery settings |
| Listening session | Dedicated synchronized player, reactions and chat |

The bottom navigation remembers the selected area on each device. The mini-player remains visible while browsing other areas.

## 3. Feature boundaries

- **Shared between paired devices:** pairing, partner presence/state, shared library, favorites, playlists, queue, listening-session controls, notes, daily answers, memories, letters, moods, affection notifications, and the next-meeting timestamp.
- **Local to each device:** theme customization, headphone-delay compensation, volume/playback preferences, and selected navigation tab.
- **Music rights:** users should upload only audio they have the right to share.

## 4. Code map

| File/folder | Responsibility |
| --- | --- |
| `index.html` | App screens and accessible UI elements |
| `style.css` | Responsive layout, themes, player, navigation and feature styling |
| `app.js` | Browser state, audio player, socket client, rendering and UI events |
| `index.js` | Express server, authentication, persistence, APIs and Socket.IO events |
| `sw.js` | Offline app-shell cache; API/audio/socket traffic stays network-only |
| `embed.html` | Embedded external-player bridge |
| `manifest.webmanifest`, icons | PWA install metadata and artwork |
| `test/` | Server smoke, client, feature, session and login tests |
| `mobile/` | Flutter/Capacitor mobile wrapper and platform projects |
| `DEPLOY-RENDER.md` | Render deployment instructions |

## 5. Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000`. Run the test suite with:

```bash
npm test
```

For deployment, follow `DEPLOY-RENDER.md`. Configure a persistent data directory for server data; do not commit `data.json`, uploaded music, secrets, or build artifacts.

## 6. Important operational notes

- The service worker cache version must be incremented when shipping changed app assets.
- Live cross-device features require a reachable server and an authenticated Socket.IO connection.
- A green `/health` response confirms the process is running; it does not prove pairing, uploads, or real-time sync work end-to-end.
- Verify features with two separate accounts/devices before describing them as fully synchronized.

