# TalkStats

WhatsApp chat analyser. Upload a chat export and see who talks the most, when you talk, which words and emojis you use, and more. No login.

**Live demo:** https://whatsapp-analyzer-446573060004.europe-west1.run.app

## What you get

- Messages per person, activity by weekday and hour, activity over time
- Top words (EN/IT stopwords filtered), emojis, media, message length
- Awards, reply habits, comparison of two periods
- "Bestemmiometro": a swear counter. Italian chats are checked against `frontend/src/analysis/bestemmie.ts`, English chats against `swears.ts`
- Chat Wrapped, a shareable image of the highlights
- Filter by person and date, merge or exclude people, export to PDF
- Light and dark theme

## Privacy

The chat is read and analysed in your browser and is never uploaded. A share link stores the report numbers (names, counts, top words), not the messages, and expires after 1 hour.

## Export a chat

- **Android:** open the chat, menu (three dots), More, Export chat, Without media.
- **iPhone:** open the chat, tap the name at the top, Export Chat, Without media.

Upload the `.txt` or `.zip` as it is. Dash and bracket formats, 12 or 24 hour times, and 2 or 4 digit years are handled. The day/month order is decided once per file and defaults to day first.

## Run locally

Needs Python 3.11+ and Node.js 24+.

```sh
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload   # http://localhost:8000, API docs at /docs
```

```sh
cd frontend
npm install
npm run dev                     # http://localhost:3000, proxies /api to the backend
```

Or start both with a Firestore emulator: `docker-compose -f docker-compose.dev.yml up`.

Tests: `npm test` in `frontend/`, `python -m pytest` in `backend/`.

## Deploy

React, TypeScript, Vite and Recharts in front; FastAPI serves the site and stores share links in Firestore. Deploy to Google Cloud Run with `gcloud builds submit --config cloudbuild.yaml`, and enable Firestore TTL once so expired shares are deleted:

```sh
gcloud firestore fields ttls update expires_at --collection-group=shares --enable-ttl
```

## Layout

| Path | Content |
|---|---|
| `frontend/src/analysis/` | parser and statistics, run in the browser |
| `frontend/src/components/` | report, filters, dialogs |
| `backend/app/` | static site and share link API (`/api/share`, `/health`) |

## Credits

Italian wordlist from [Rattlyy/bestemmiometro](https://github.com/Rattlyy/bestemmiometro).

## Licence

MIT
