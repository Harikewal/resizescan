# ResizeScan — Dynamic Python (FastAPI + MySQL) Portal

A fast, privacy-first, SEO-ready **Photo KB Resizer, Document Scanner, A4 Print & Smart PDF Utility Portal** built with **FastAPI + Jinja2 + MySQL** (with automatic SQLite fallback), ready for **Google AdSense**, **Amazon Associates**, future **AI features**, and **Razorpay payments**.

## Run Locally on Windows

1. Start MySQL (e.g. XAMPP MySQL on `127.0.0.1:3306`) or keep `DB_BACKEND=auto` for automatic SQLite fallback.
2. Open PowerShell inside this folder (`C:\Users\harik\.gemini\antigravity\scratch\formready-python`) and run:

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

3. Open **http://127.0.0.1:8000** in your browser.
   - Health check & DB status: `http://127.0.0.1:8000/health`
   - Dynamic SEO Sitemap: `http://127.0.0.1:8000/sitemap.xml`
   - Inspect Contact Messages: `python view_messages.py`

## Production Environment Variables (`.env`)

Copy `.env.example` to `.env` before deploying and set:
- `ENVIRONMENT=production`
- `SITE_URL=https://yourdomain.com` (updates `canonical`, `og:url`, `og:image`, and `/sitemap.xml`)
- `CONTACT_EMAIL=support@yourdomain.com`
- `DB_BACKEND=mysql` with managed MySQL credentials (`MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DB`, optional `MYSQL_SSL_CA`)
- `AMAZON_PARTNER_TAG` (once Amazon Associates is approved)
- Optional future extensions: `GEMINI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
