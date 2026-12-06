"""Lightweight rule-based Help Assistant for ResizeScan WebSocket chat."""

import re
from app.tools_data import TOOLS

STOP_WORDS = {"how", "can", "i", "to", "the", "a", "an", "is", "my", "for", "in", "on", "of", "and", "do", "you", "me", "what", "why", "with"}

def _search_tools_and_faqs(raw_text: str) -> dict | None:
    words = {w for w in re.findall(r"[a-z0-9]+", raw_text.lower()) if len(w) > 1 and w not in STOP_WORDS}
    if not words:
        return None

    best_score = 0
    best_result = None

    for tool in TOOLS:
        slug_url = f"/tools/{tool['slug']}"
        tool_text = f"{tool['name']} {tool['short_desc']} {tool.get('keywords', '')}".lower()
        tool_words = set(re.findall(r"[a-z0-9]+", tool_text))

        # 1. Check har FAQ (question + answer)
        for faq_q, faq_a in tool.get("faqs", []):
            q_words = set(re.findall(r"[a-z0-9]+", faq_q.lower()))
            score = len(words & q_words) * 3 + len(words & tool_words)
            if score > best_score:
                best_score = score
                best_result = {
                    "reply": faq_a,
                    "link": {"label": f"Open {tool['name']} →", "url": slug_url},
                }

        # 2. Check general tool description
        score = len(words & tool_words) * 2
        if score > best_score:
            best_score = score
            best_result = {
                "reply": tool["short_desc"],
                "link": {"label": f"Open {tool['name']} →", "url": slug_url},
            }

    return best_result if best_score >= 2 else None

def get_bot_reply(text: str) -> dict:
    q = (text or "").strip().lower()
    q_words = set(re.findall(r"[a-z0-9]+", q))

    if q in {"hi", "hello", "hey", "hii", "namaste"}:
        return {
            "reply": "Hello! 👋 Ask me about SSC, UPSC, PAN, Railway, NEET photo sizes, Document Scanner, Photo-Sign Joiner, or Privacy.",
            "link": None,
        }
    if q_words & {"thank", "thanks", "thx", "bye", "ok", "okay", "great", "nice"}:
        return {
            "reply": "You're welcome! 😊 Let me know anytime you need help with photos, scans, or PDFs.",
            "link": None,
        }
    if "edit" in q and "pdf" in q:
        return {
            "reply": "We don't have an existing-PDF text editor yet. You can scan/crop new PDFs with Document Scanner, or request a PDF Editor tool!",
            "link": {"label": "Request PDF Editor →", "url": "/contact"},
        }
    if "hra" in q or "rent" in q or "landlord" in q:
        return {
            "reply": "Generate monthly, quarterly, or annual HRA rent receipts with Landlord PAN (mandatory if annual rent exceeds ₹1,00,000).",
            "link": {"label": "Open HRA Rent Receipt →", "url": "/tools/rent-receipt-generator"},
        }
    if "ssc" in q:
        return {
            "reply": "SSC Photo needs 20–50 KB (3.5×4.5 cm) and Signature needs 10–20 KB (4.0×2.0 cm).",
            "link": {"label": "Open SSC Resizer →", "url": "/tools/ssc-photo-resizer"},
        }
    if "upsc" in q:
        return {
            "reply": "UPSC OTR Photo is square (350×350 to 1000×1000 px, 20–300 KB).",
            "link": {"label": "Open UPSC Resizer →", "url": "/tools/upsc-photo-resizer"},
        }
    if "pan" in q or "nsdl" in q or "uti" in q:
        return {
            "reply": "NSDL/UTIITSL PAN Photo is 213×213 px (2.5×3.5 cm, ≤50 KB) and Signature ≤10–60 KB.",
            "link": {"label": "Open PAN Resizer →", "url": "/tools/pan-card-resizer"},
        }
    if "railway" in q or "rrb" in q or "ibps" in q or "bank" in q:
        return {
            "reply": "Use Railway & IBPS Resizer for Photo, Signature, Left Thumb Impression, and Handwritten Declaration presets.",
            "link": {"label": "Open Railway/IBPS Resizer →", "url": "/tools/railway-ibps-resizer"},
        }
    if "neet" in q or "jee" in q or "nta" in q:
        return {
            "reply": "NEET/JEE supports Passport Photo (10–200 KB), 4×6 Postcard Photo (50–300 KB), Signature & Thumb.",
            "link": {"label": "Open NEET/JEE Resizer →", "url": "/tools/neet-jee-resizer"},
        }
    if "merge" in q and "pdf" in q:
        return {
            "reply": "Combine 2 or more PDFs into one clean PDF with page ranges (1-3, 5), rotation, and zero server uploads.",
            "link": {"label": "Open Merge PDF →", "url": "/tools/merge-pdf"},
        }
    if "join" in q or "merge" in q:
        return {
            "reply": "Use Photo & Signature Joiner to merge your photo and signature into one JPG (vertical or side-by-side).",
            "link": {"label": "Open Photo-Sign Joiner →", "url": "/tools/photo-signature-joiner"},
        }
    if "qr" in q:
        return {
            "reply": "For UPI payments, scan the dynamic QR on our Plans & Support page using GPay/PhonePe. (We don't have a general QR decoder tool yet!)",
            "link": {"label": "View Plans & UPI QR →", "url": "/pricing"},
        }
    if "scan" in q or "crop" in q:
        return {
            "reply": "Document Scanner supports 4-corner perspective crop, Magic Scan shadow removal, and under-300KB PDF export.",
            "link": {"label": "Open Doc Scanner →", "url": "/tools/document-scanner"},
        }
    if "webp" in q or "exif" in q or "convert" in q:
        return {
            "reply": "Convert PNG or WebP screenshots to clean JPG (or WebP/PNG) while automatically stripping camera EXIF/GPS metadata.",
            "link": {"label": "Open Format Converter →", "url": "/tools/image-format-converter"},
        }
    if "pdf" in q:
        return {
            "reply": "Convert multiple JPG/PNG images into one clean PDF under 200KB, 300KB, or 500KB.",
            "link": {"label": "Open Image to PDF →", "url": "/tools/image-to-pdf"},
        }
    if "a4" in q or "passport" in q or "sheet" in q:
        return {
            "reply": "Create a 300-DPI printable A4 sheet with 6, 8, 12, or 24 passport photos and cut lines.",
            "link": {"label": "Open A4 Photo Sheet →", "url": "/tools/passport-photo-sheet"},
        }
    if "resume" in q or "cv" in q:
        return {
            "reply": "Build a clean, watermark-free 1-page ATS resume and save directly as PDF.",
            "link": {"label": "Open ATS Resume Maker →", "url": "/tools/resume-maker"},
        }
    if "typing" in q or "wpm" in q:
        return {
            "reply": "Practice 35 WPM SSC CHSL, CGL DEST, and RRB NTPC typing tests with live accuracy stats.",
            "link": {"label": "Open Typing Test →", "url": "/tools/typing-speed-test"},
        }
    if "hra" in q or "rent" in q or "gst" in q or "invoice" in q:
        return {
            "reply": "Generate watermark-free HRA Rent Receipts or GST Invoices locally in your browser.",
            "link": {"label": "Open GST Invoice Maker →", "url": "/tools/invoice-generator"},
        }
    if "age" in q or "eligib" in q:
        return {
            "reply": "Check exact Years, Months & Days on any exam cutoff date with category age-relaxation rules.",
            "link": {"label": "Open Age Calculator →", "url": "/tools/exam-age-calculator"},
        }
    if "kb" in q or "compress" in q or "resize" in q or "size" in q:
        return {
            "reply": "Use Photo KB Compressor to hit exact 10KB, 20KB, 50KB, 100KB, or custom width/height limits.",
            "link": {"label": "Open KB Compressor →", "url": "/tools/photo-kb-compressor"},
        }
    if "upi" in q or "support" in q or "plan" in q or "price" in q or "pro" in q:
        return {
            "reply": "All 17 tools are 100% free! You can check upcoming Pro/Cyber Cafe plans or support via UPI.",
            "link": {"label": "View Plans & Support →", "url": "/pricing"},
        }
    if "safe" in q or "privacy" in q or "upload" in q:
        return {
            "reply": "100% private! All 17 tools process files locally in your browser with zero server uploads and EXIF/GPS stripping.",
            "link": {"label": "Read Trust Center →", "url": "/trust-center"},
        }

    matched = _search_tools_and_faqs(text or "")
    if matched:
        return matched

    return {
        "reply": "Ask me about SSC, UPSC, PAN, Railway, NEET, Doc Scanner, Photo-Sign Joiner, or Privacy!",
        "link": {"label": "Contact Support →", "url": "/contact"},
    }
