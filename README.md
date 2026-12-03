# NewsCast

**Paste a news link. Listen in a minute.**

NewsCast turns a news article into a podcast-style listen. Paste a link, including a Google News link, and NewsCast:

1. finds the real article,
2. pulls out the story without the ads and menus,
3. reads it to you in a natural voice.

Audio starts within seconds, while the rest of the article is still being prepared.

![NewsCast front page in light mode](docs/home-light.jpg)

<details>
<summary>Dark mode</summary>

![NewsCast front page in dark mode](docs/home-dark.jpg)

</details>

## Features

- **Works with almost any news site.** It extracts the title, source, author, date, lead image and body text. It also follows Google News links (`news.google.com/rss/articles/…`) to the publisher.
- **Playback starts early.** The article is spoken in parts. The first part is short so audio arrives in seconds, and the others are made in parallel while you listen. While parts are still arriving, the progress bar shows "Preparing audio… 3 of 8 parts".
- **A real player.**
  - Play/pause and skip 15 seconds either way.
  - Speeds from 0.75× to 2×, and a seek bar with time remaining.
  - Keyboard shortcuts: Space, ← and →.
  - A mini player at the bottom opens into a full **Now Playing** view.
- **Live transcript.** The sentence being read is highlighted, and tapping any sentence jumps to it.
- **Listen later.** Save links to an **Up next** queue and they play one after another.
  - Each link shows its real title.
  - Reorder by dragging, or with the arrow keys; screen readers announce each move.
- **Voices and languages.** Twelve neural voices: English (India, US, UK), Hindi, Tamil and Malayalam.
- **Quick listen (optional).** A two-minute spoken summary written by Claude, in the chosen voice's language. It is only offered when an Anthropic API key is configured; the rest of the app works without it.
- **MP3 download** of any finished article.
- **Cache.** Converting the same article with the same voice again replays instantly.
- **Clear error messages.** Paywalled pages, blocked sites, pages that are too short and timeouts each get a message that says what happened and what to try.
- **Accessible and responsive.**
  - Meets WCAG AA contrast in light and dark themes.
  - Visible focus, 44px touch targets, and respects reduced-motion settings.
  - Laid out for phones first.

## Tech stack

| Area       | Choice                                                                               |
| ---------- | ------------------------------------------------------------------------------------ |
| Frontend   | React 19, TypeScript, Vite, CSS Modules with design tokens (no UI kit), Lucide icons |
| Backend    | FastAPI, Pydantic, httpx                                                             |
| Extraction | trafilatura, with readability-lxml as a fallback                                     |
| Speech     | edge-tts (Microsoft neural voices)                                                   |
| Summaries  | Anthropic Claude (`claude-haiku-5-5` by default)                                     |
| Testing    | pytest, Vitest, React Testing Library                                                |
| Tooling    | uv, Ruff, Black, ESLint, Prettier, pre-commit, GitHub Actions                        |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React app] --> Player[Chunked audio player]
    end

    UI -- "POST /api/v1/conversions" --> API
    API -- "SSE: article, chunk × N, done" --> UI
    Player -- "GET /api/v1/audio/…mp3 (byte ranges)" --> API

    subgraph API[FastAPI backend]
        Guard[URL guard<br/>SSRF checks] --> GN[Google News<br/>decoder]
        GN --> Fetch[Fetcher<br/>re-checks every redirect]
        Fetch --> Extract[Extractor<br/>trafilatura → readability]
        Extract --> Sum[Summarizer<br/>Quick listen only]
        Sum --> Chunk[Sentence splitter<br/>and chunker]
        Chunk --> TTS[edge-tts<br/>3 parts in parallel]
        TTS --> Store[(Cache and audio<br/>storage)]
    end

    Sum -. optional .-> Claude[Anthropic API]
    TTS --> Voices[Microsoft neural voices]
    Fetch --> Sites[News sites]
```

A conversion is a single request that streams **server-sent events**:

1. `article`: metadata and the full list of sentences. The page can show the article right away.
2. `chunk`, once per part, in order: the part's audio URL, duration and the start time of each sentence.
3. `done`: the URL of the full MP3 and the exact duration. If something fails partway, an `error` event is sent instead.

Errors that can be detected up front, such as a bad URL, a blocked host or a page with no article, are raised before the stream starts. They get real HTTP status codes and a consistent JSON body:

```json
{
  "error": {
    "code": "site_blocked",
    "message": "This site blocks automated reading. Try another source for the same story."
  }
}
```

The frontend's `ChunkedPlayer` plays the parts through one `<audio>` element on a single continuous timeline. Seeking, skipping and time remaining all work across parts. Once the full file exists, the player switches to it at the next part boundary.

## Getting started

**Requirements:** Python 3.12 with [uv](https://docs.astral.sh/uv/), and Node 24.

```bash
git clone https://github.com/itzRahulanand/newscast.git
cd newscast
```

**Backend** (http://localhost:8000, interactive docs at `/docs`):

```bash
cd backend
cp .env.example .env
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

**Frontend** (http://localhost:5173; it forwards `/api` to the backend):

```bash
cd frontend
npm install
npm run dev
```

**Optional pre-commit hooks** (run from the repo root):

```bash
uvx pre-commit install
```

## Configuration

All settings come from environment variables; nothing secret is stored in the code. See [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example).

| Variable                                       | Default                     | Purpose                                                      |
| ---------------------------------------------- | --------------------------- | ------------------------------------------------------------ |
| `CORS_ORIGINS`                                 | `["http://localhost:5173"]` | Browser origins allowed to call the API                      |
| `LOCAL_STORAGE_DIR`                            | `.data`                     | Where audio and metadata are cached                          |
| `FETCH_TIMEOUT_S`                              | `10`                        | Time limit for fetching an article page                      |
| `FETCH_MAX_BYTES`                              | `5000000`                   | Largest page that will be downloaded                         |
| `MIN_ARTICLE_WORDS` / `MAX_ARTICLE_CHARS`      | `150` / `60000`             | Bounds on article length                                     |
| `TTS_CONCURRENCY`                              | `3`                         | Parts synthesized in parallel                                |
| `CONVERT_RATE_LIMIT` / `CONVERT_RATE_WINDOW_S` | `10` / `60`                 | Conversions allowed per IP per window                        |
| `ANTHROPIC_API_KEY`                            | not set                     | Turns on Quick listen when present                           |
| `SUMMARY_MODEL`                                | `claude-haiku-5-5`          | Claude model used for summaries                              |
| `VITE_API_BASE_URL` (frontend)                 | empty                       | Backend URL, needed only if it is served from another origin |

## API

All endpoints are under `/api/v1`.

| Method | Path                      | Description                                                                                                        |
| ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `POST` | `/conversions`            | `{ url, voice?, mode?: "full" \| "summary" }`. Returns the SSE stream described above. Rate-limited.               |
| `GET`  | `/conversions/{id}`       | Metadata, transcript and timings of a finished conversion                                                          |
| `POST` | `/previews`               | `{ url }`. Returns the title, source and estimated minutes without making audio (used by the queue). Rate-limited. |
| `GET`  | `/audio/{id}/{index}.mp3` | One part of the audio                                                                                              |
| `GET`  | `/audio/{id}.mp3`         | The full MP3; add `?download=1` to download it as a file                                                           |
| `GET`  | `/voices`                 | Available voices and the default                                                                                   |
| `GET`  | `/features`               | Which optional features are turned on, e.g. `{ quick_listen, accounts }`                                           |
| `GET`  | `/health`                 | Liveness check                                                                                                     |

## Testing

```bash
cd backend && uv run pytest && uv run ruff check . && uv run black --check .
cd frontend && npm test && npm run lint && npm run typecheck && npm run build
```

The backend tests cover:

- the SSRF guard: private, loopback, link-local and IPv6 addresses, and redirects to them;
- Google News decoding, and extraction from saved HTML fixtures;
- sentence splitting in English and Hindi;
- the SSE flow, caching, byte-range responses, rate limiting and summary mode.

Speech synthesis and Claude are mocked, so the tests never call external services.

The frontend tests cover:

- the stream parser and the player's timeline maths;
- the chunked player: waiting for the next part, seeking across parts, switching to the full file, and starting the next article;
- the form, the voice options, queue reordering, and transcript highlighting.

GitHub Actions runs all of these on every push and pull request.

## Deployment

The plan is to deploy both apps on Vercel: the frontend as a static site, and the backend on Vercel's Python runtime. The frontend will forward `/api/*` to the backend, so production needs no CORS setup. A Dockerfile for running the backend elsewhere is also planned.

## Challenges and decisions

- **Google News links aren't plain redirects.** The publisher's URL is encoded, and newer links need a call to Google's internal `batchexecute` endpoint. NewsCast includes a small decoder with fixture tests. If Google changes the format, the user is asked to open the link once and paste the publisher's URL instead.
- **Streaming instead of background jobs.** Serverless platforms can't keep jobs running after a request ends. So each conversion does its work inside one streaming response, and the client starts playing as soon as the first part arrives.
- **Parts rather than MediaSource.** iPhone Safari doesn't support the standard MediaSource API. Instead the player walks through separate MP3 files on one virtual timeline. Because edge-tts produces constant-bitrate MP3 frames, the parts can be joined byte for byte into one valid file for download.
- **Getting audio to start sooner.** The first part is kept to about 250 characters and the next to about 900, so audio starts quickly. Later parts are larger, which means fewer requests.
- **Safari autoplay.** Audio arrives seconds after the click, by which point Safari no longer counts it as user-initiated. A silent clip played during the click unlocks the `<audio>` element.
- **SSRF protection.** Users can submit any URL, so the fetcher:
  - checks that every DNS answer is a public address;
  - follows redirects manually and checks each hop again;
  - limits the time, the download size and the content type.

  The remaining risk of DNS rebinding is documented in the code.

- **Copyright.** Audio is only generated when someone asks for it, and is served by random, unguessable ids. There is no public library or browse endpoint, and audio responses carry `noindex`.
- **Known shortcuts.** Rate limiting is kept in memory, so on serverless it applies per instance. The queue and history live in the browser until accounts are added. Both are marked in the code with notes on when to upgrade.

## Roadmap

- Accounts with Supabase (email and Google sign-in), plus a synced queue, history and resume.
- Installable PWA with lock-screen controls through the Media Session API.
- Production deployment on Vercel.
