"""KagazSet — Dynamic FastAPI Portal Entrypoint."""

import re
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, Form, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import HTMLResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from app.chat_bot import get_bot_reply

from app.affiliates import get_affiliates_for_tool
from app.config import BASE_DIR, settings
from app.db import get_active_backend, init_db, save_contact_message
from app.routers.extensions import router as extensions_router
from app.security import SecurityHeadersMiddleware, enforce_rate_limit, verify_same_origin
from app.tools_data import TOOLS, TOOLS_BY_SLUG

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Dynamic, privacy-first Exam Photo, Signature & PDF Utility Portal.",
    docs_url="/api/docs" if settings.ENVIRONMENT == "development" else None,
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(SecurityHeadersMiddleware)
app.include_router(extensions_router)

STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
templates = Jinja2Templates(directory=str(TEMPLATES_DIR), auto_reload=True)


TOOL_CATEGORIES = list(dict.fromkeys(t.get("category", "General") for t in TOOLS))


def base_ctx(request: Request, **extra):
    return {
        "request": request,
        "app_name": settings.APP_NAME,
        "app_tagline": settings.APP_TAGLINE,
        "site_url": settings.SITE_URL.rstrip("/"),
        "contact_email": settings.CONTACT_EMAIL,
        "tools": TOOLS,
        "categories": TOOL_CATEGORIES,
        **extra,
    }


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse(
        "index.html",
        base_ctx(request, active_nav="home"),
    )


@app.get("/tools/{slug}", response_class=HTMLResponse)
async def tool_page(request: Request, slug: str):
    clean_slug = slug.removesuffix(".html")
    tool = TOOLS_BY_SLUG.get(clean_slug)
    if not tool:
        raise HTTPException(status_code=404, detail="Tool not found")
    related_tools = [t for t in TOOLS if t["slug"] != clean_slug][:4]
    affiliate_items = get_affiliates_for_tool(tool)
    return templates.TemplateResponse(
        tool["template"],
        base_ctx(
            request,
            tool=tool,
            related_tools=related_tools,
            affiliate_items=affiliate_items,
            active_nav=clean_slug,
        ),
    )


@app.get("/about", response_class=HTMLResponse)
async def about_page(request: Request):
    return templates.TemplateResponse("about.html", base_ctx(request, active_nav="about"))


@app.get("/privacy-policy", response_class=HTMLResponse)
async def privacy_page(request: Request):
    return templates.TemplateResponse("privacy.html", base_ctx(request, active_nav="privacy"))


@app.get("/disclaimer", response_class=HTMLResponse)
async def disclaimer_page(request: Request):
    return templates.TemplateResponse("disclaimer.html", base_ctx(request, active_nav="disclaimer"))


@app.get("/terms", response_class=HTMLResponse)
async def terms_page(request: Request):
    return templates.TemplateResponse("terms.html", base_ctx(request, active_nav="terms"))


@app.get("/trust-center", response_class=HTMLResponse)
async def trust_center_page(request: Request):
    return templates.TemplateResponse("trust_center.html", base_ctx(request, active_nav="trust"))


@app.get("/pricing", response_class=HTMLResponse)
async def pricing_page(request: Request):
    return templates.TemplateResponse(
        "pricing.html",
        base_ctx(
            request,
            active_nav="pricing",
            upi_id=settings.UPI_ID.strip(),
            upi_name=(settings.UPI_NAME.strip() or settings.APP_NAME),
        ),
    )


ALLOWED_CONTACT_TOPICS = {
    "Exam Preset Request",
    "Bug Report",
    "Business Inquiry",
    "General Feedback",
}


@app.get("/contact", response_class=HTMLResponse)
async def contact_get(request: Request):
    return templates.TemplateResponse(
        "contact.html",
        base_ctx(
            request,
            active_nav="contact",
            submitted=False,
            error="",
            form_name="",
            form_email="",
            form_msg="",
            form_topic="Exam Preset Request",
        ),
    )


@app.post(
    "/contact",
    response_class=HTMLResponse,
    dependencies=[Depends(verify_same_origin), Depends(enforce_rate_limit)],
)
async def contact_post(
    request: Request,
    name: str = Form(...),
    email: str = Form(...),
    message: str = Form(...),
    topic: str = Form("General Feedback"),
):
    clean_name = name.strip()[:80]
    clean_email = email.strip()[:120]
    clean_msg = message.strip()[:1500]
    clean_topic = topic if topic in ALLOWED_CONTACT_TOPICS else "General Feedback"

    if len(clean_name) < 2 or not EMAIL_RE.match(clean_email) or len(clean_msg) < 5:
        return templates.TemplateResponse(
            "contact.html",
            base_ctx(
                request,
                active_nav="contact",
                submitted=False,
                error="Please enter a valid name, email, and message (at least 5 characters).",
                form_name=clean_name,
                form_email=clean_email,
                form_msg=clean_msg,
                form_topic=clean_topic,
            ),
            status_code=400,
        )

    save_contact_message(clean_name, clean_email, f"[{clean_topic}] {clean_msg}")
    return templates.TemplateResponse(
        "contact.html",
        base_ctx(
            request,
            active_nav="contact",
            submitted=True,
            error="",
            form_name="",
            form_email="",
            form_msg="",
            form_topic="Exam Preset Request",
        ),
    )


@app.get("/robots.txt", response_class=PlainTextResponse)
async def robots_txt():
    base = settings.SITE_URL.rstrip("/")
    return f"User-agent: *\nAllow: /\n\nSitemap: {base}/sitemap.xml\n"


@app.get("/sitemap.xml")
async def sitemap_xml():
    base = settings.SITE_URL.rstrip("/")
    urls = [
        (f"{base}/", "1.0"),
        *[
            (f"{base}/tools/{t['slug']}", "0.9")
            for t in TOOLS
        ],
        (f"{base}/about", "0.5"),
        (f"{base}/trust-center", "0.6"),
        (f"{base}/pricing", "0.6"),
        (f"{base}/privacy-policy", "0.5"),
        (f"{base}/disclaimer", "0.5"),
        (f"{base}/terms", "0.4"),
        (f"{base}/contact", "0.5"),
    ]
    entries = "\n".join(
        f"  <url><loc>{loc}</loc><priority>{prio}</priority></url>" for loc, prio in urls
    )
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{entries}\n</urlset>\n'
    return Response(content=xml, media_type="application/xml")


@app.get("/manifest.json")
async def manifest_json():
    content = (STATIC_DIR / "manifest.json").read_text(encoding="utf-8")
    return Response(content=content, media_type="application/manifest+json")


@app.get("/sw.js")
async def service_worker_js():
    content = (STATIC_DIR / "sw.js").read_text(encoding="utf-8")
    return Response(
        content=content,
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "db_backend": get_active_backend(),
    }


@app.exception_handler(404)
async def not_found_handler(request: Request, _exc: HTTPException):
    return templates.TemplateResponse(
        "404.html",
        base_ctx(request, active_nav=""),
        status_code=404,
    )


@app.exception_handler(500)
async def server_error_handler(request: Request, _exc: Exception):
    return templates.TemplateResponse(
        "404.html",
        base_ctx(request, active_nav=""),
        status_code=500,
    )

@app.websocket("/ws/chat")
async def websocket_chat(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({
        "reply": "Hi! 👋 Ask me about exam photo KB sizes, Document Scanner, or Privacy.",
        "link": None,
    })
    msg_count = 0
    try:
        while True:
            try:
                data = await websocket.receive_json()
            except (ValueError, TypeError):
                await websocket.send_json({"reply": "Please send a valid text question.", "link": None})
                continue
            if not isinstance(data, dict):
                continue
            msg_count += 1
            if msg_count > 40:
                await websocket.send_json({"reply": "Session message limit reached. Reopen chat to continue.", "link": None})
                await websocket.close(code=1008)
                break
            user_msg = str(data.get("message", "")).strip()[:300]
            if not user_msg:
                continue
            await websocket.send_json(get_bot_reply(user_msg))
    except WebSocketDisconnect:
        pass
