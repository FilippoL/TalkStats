# TalkStats - WhatsApp Chat Analyzer

> Ever wondered who sends the most messages in your group chat? Or what time your friends are most active? Maybe you're curious about your group's favorite emojis? Well, wonder no more!

A full-stack web app that turns your boring WhatsApp chat exports into beautiful, insightful analytics. No login required. The chat is analysed in your browser; only a shared report is stored on the server, for 1 hour.

**Live Demo: [whatsapp-analyzer-446573060004.europe-west1.run.app](https://whatsapp-analyzer-446573060004.europe-west1.run.app)**

---

## What Can It Do?

### Statistics & Analytics
- **Message counts** per author - finally settle who's the chattiest
- **Time-based analysis** - are you a morning person or a midnight messenger?
- **Word frequency** - discover your group's favorite words (stopwords filtered for EN/IT)
- **Message length stats** - who writes novels vs who sends "ok"

### Emoji Statistics
- **Top emojis** - see the most used emojis in the chat
- **Per-author emoji breakdown** - who uses the most 😂? Who's the ❤️ spammer?
- **Total emoji count** - quantify the expressiveness of your conversations

### Bestemmiometro (The Blasphemy Meter)
A *very serious* swear counter. Italian chats are checked against the phrases in `frontend/src/analysis/bestemmie.ts`, English chats against the word list in `swears.ts`. Only whole words count, stretched spellings included.

**Note:** Supports both Italian and English blasphemy detection using curated wordlists.

Features:
- Per-author rankings and per-capita stats (bestemmie per 100 messages)
- Climax detection (repeated vowels like "diooooo" or "madonnaaaa")
- Consecutive streak tracking
- Timeline visualization
- Beautiful pie charts and stacked bar visualizations

Because science.

### The report
- Who talks the most, when you talk (weekday by hour), activity over time
- Words, emojis, media, message length
- Awards, reply habits, comparison of two periods
- Chat Wrapped: a shareable image of the highlights
- Light and dark theme

### Filter, export, share
- Filter by person and date, merge or exclude people
- Export to PDF
- Share a read-only link (expires in 1 hour)

## Privacy
The chat is read and analysed in your browser and is never uploaded. A share link stores the report numbers (names, counts, top words), not the messages, for 1 hour.

## Tech Stack

### Backend
- **FastAPI 0.104.1** - Modern Python web framework with automatic OpenAPI docs
- **Python 3.11+** - Because we're not animals
- **Pydantic** - Data validation that doesn't suck

### Frontend
- **React 18** - UI library
- **TypeScript** - Types are your friends
- **Vite 5.0** - Fast build tool
- **Recharts 2.10** - Beautiful charts
- **date-fns** - Date utilities

### Deployment
- **Docker** - Multi-stage builds for small images
- **Google Cloud Run** - Serverless deployment, European servers

---

## Getting Started

### Prerequisites
- Python 3.11+
- Node.js 24+
- npm or yarn

### Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API available at `http://localhost:8000`  
Swagger docs at `http://localhost:8000/docs`

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend available at `http://localhost:3000`

The Vite dev server proxies `/api/*` requests to the backend automatically.

---

## Docker Deployment

### Development with Docker Compose

```bash
# Start all services (Firestore emulator, Backend, Frontend)
docker-compose -f docker-compose.dev.yml up

# Backend at http://localhost:8000
# Frontend at http://localhost:3000
# Firestore emulator at localhost:8080
```

### Local Docker Build

```bash
docker build -t whatsapp-analyzer .
docker run -p 8000:8000 whatsapp-analyzer
```

### Deploy to Google Cloud Run

```bash
gcloud builds submit --config cloudbuild.yaml
```

---

## Project Structure

```
├── backend/app/            # serves the site and stores share links
│   ├── api/routes.py
│   ├── services/firestore_client.py
│   └── main.py
├── frontend/src/
│   ├── analysis/           # parser and all statistics, run in the browser
│   ├── components/         # report, filters, modals
│   └── App.tsx
├── frontend/tests/
├── Dockerfile
├── docker-compose.dev.yml
└── cloudbuild.yaml
```

---

## How to Export WhatsApp Chats

### On Android
1. Open WhatsApp → Go to the chat
2. Tap **⋮** (three dots) → **More** → **Export chat**
3. Choose **Without Media**
4. Save/share the `.txt` or `.zip` file

### On iPhone
1. Open WhatsApp → Go to the chat
2. Tap the contact/group name at the top
3. Scroll down → **Export Chat**
4. Choose **Without Media**
5. Save the `.txt` or `.zip` file

> **Tip:** You can upload the `.zip` file directly - no need to unzip it first!

### Supported Formats
The parser handles these WhatsApp export formats, with 12 or 24 hour times. The date order (day or month first) is decided once per file and defaults to day first:

```
# Dash format (common in English exports)
12/25/23, 14:30 - John: Hello!

# Bracket format (common in Italian/European exports)  
[25/12/23, 14:30:45] John: Ciao!

# Also handles:
- 2-digit and 4-digit years (23 or 2023)
- With or without seconds
```

---

## API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/share` | POST | Store a report snapshot, returns a link ID |
| `/api/share/{id}` | GET | Get a shared report |
| `/health` | GET | Health check |

## How It Works

`frontend/src/analysis/` parses the export (`.txt` or `.zip`) and computes every number in the browser. The server serves the site and stores share snapshots in Firestore.

Enable Firestore TTL once, so expired shares are deleted:

```bash
gcloud firestore fields ttls update expires_at --collection-group=shares --enable-ttl
```

Run the tests with `npm test` in `frontend/` and `python -m pytest` in `backend/`.

## Contributing

PRs welcome! Some ideas:
- [ ] More WhatsApp export format support
- [x] ~~Export to PDF~~ ✅ Done!
- [x] ~~Share links~~ ✅ Done!
- [x] Dark mode
- [ ] More languages for stopwords/sentiment
- [x] ~~Unit tests~~ ✅ Started! (emoji analysis test suite added)

---

## License

MIT - Do whatever you want with it.

---

## Acknowledgments

- [emoji](https://github.com/carpedm20/emoji) for comprehensive emoji detection
- [Recharts](https://recharts.org/) for beautiful charts
- [FastAPI](https://fastapi.tiangolo.com/) for making Python APIs fun
- [Rattlyy/bestemmiometro](https://github.com/Rattlyy/bestemmiometro) for the comprehensive bestemmie.txt wordlist
- My Italian friends for... inspiring the Bestemmiometro feature

---

*Made with mass amounts of coffee and probably too many WhatsApp messages*


