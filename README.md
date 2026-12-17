# ResizeScan

A privacy-first web portal with 18 document and photo tools for Indian exam forms, government IDs and everyday paperwork.

**Live:** [resizescan.com](https://resizescan.com)

All image and PDF processing runs in the browser, so user files never leave the device. The FastAPI backend serves the pages, handles the contact form and runs a real-time help assistant over WebSockets.

## Features

**Photo and signature tools**
- Exam-specific resizers with official size presets: SSC, UPSC, Railway (RRB) and IBPS, NEET / JEE (NTA), PAN card
- Photo KB compressor and resizer that hits a target file size
- Signature enhancer and resizer
- Photo and signature joiner (single JPG)
- Passport photo A4 sheet maker
- Image format converter with EXIF metadata removal

**PDF and document tools**
- Document scanner to PDF (four-corner crop with perspective correction, image filters)
- JPG / PNG to PDF with a target file size
- Merge PDF with page ranges, rotation and reordering

**Generators and utilities**
- GST and business invoice maker (PDF)
- HRA rent receipt generator (PDF)
- ATS-friendly resume maker
- Exam age eligibility calculator
- Typing speed test

**Help assistant**
- Real-time chat over a FastAPI WebSocket endpoint (`/ws/chat`)
- Answers questions on photo sizes, scanning and privacy, and links to the right tool
- Per-session message limit to prevent abuse

## Tech stack

| Layer    | Technology                                                    |
|----------|---------------------------------------------------------------|
| Backend  | Python 3.12, FastAPI, Uvicorn, Pydantic Settings              |
| Frontend | Jinja2 templates, vanilla JavaScript, Canvas API, CSS         |
| Database | MySQL (PyMySQL), with automatic SQLite fallback for local use |
| Delivery | Docker, Cloudflare DNS/SSL, PWA (service worker, manifest)    |

## Architecture

```
Browser
 ├── Tool pages (HTML + JS)     image/PDF processing runs locally, nothing is uploaded
 ├── WebSocket /ws/chat  ─────► FastAPI ── rule-based help assistant
 └── POST /contact       ─────► FastAPI ── rate limit + origin check ──► MySQL / SQLite
```

## Security

- Strict Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy on every response
- HSTS in production
- Sliding-window rate limiter on POST endpoints
- Same-origin check on form submissions
- No user files are stored on the server

## Project structure

```
app/
  main.py          routes, WebSocket chat, error handlers
  chat_bot.py      help assistant logic
  security.py      security headers, rate limiter, origin check
  db.py            MySQL / SQLite data access
  config.py        settings loaded from environment variables
  tools_data.py    tool definitions, presets and SEO metadata
  routers/         extension endpoints
templates/         Jinja2 page templates
static/            CSS, JavaScript, icons, service worker
```

## Running locally

Requires Python 3.12+.

```bash
git clone https://github.com/Harikewal/resizescan.git
cd resizescan
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000. With `DB_BACKEND=auto` the app uses MySQL if it is reachable and falls back to SQLite otherwise.

### With Docker

```bash
docker build -t resizescan .
docker run -p 8000:8000 --env-file .env resizescan
```

### Useful endpoints

- `GET /health`: service status and active database backend
- `GET /sitemap.xml`: generated sitemap for all tools

## Configuration

All settings are read from environment variables. See [`.env.example`](.env.example) for the full list.

| Variable      | Purpose                                                 |
|---------------|---------------------------------------------------------|
| `ENVIRONMENT` | `development` or `production` (enables HSTS)            |
| `SITE_URL`    | Public URL, used for canonical links and the sitemap    |
| `DB_BACKEND`  | `auto`, `mysql` or `sqlite`                             |
| `MYSQL_*`     | MySQL connection settings when using MySQL              |

## Author

**Harikewal Kushwaha**, Senior Backend Engineer
[LinkedIn](https://linkedin.com/in/harikewal-kushwaha)
