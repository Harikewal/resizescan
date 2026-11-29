"""
Category-aware Affiliate Recommendation Registry.
Set AMAZON_PARTNER_TAG in .env once your Amazon Associates account is approved
to automatically attach ?tag=YOUR_TAG to Amazon search/product links.
"""

from urllib.parse import quote_plus
from app.config import settings


def _amazon_search_url(query: str) -> str:
    base = f"https://www.amazon.in/s?k={quote_plus(query)}"
    tag = (settings.AMAZON_PARTNER_TAG or "").strip()
    if tag:
        return f"{base}&tag={quote_plus(tag)}"
    return base


AFFILIATES_BY_CATEGORY = {
    "Exam & ID": [
        {
            "badge": "Exam Books",
            "title": "Latest SSC, UPSC & Railway Previous Year Solved Papers",
            "desc": "Compare top-rated updated chapterwise books and practice sets for 2026–2027 exams.",
            "cta": "Browse Books →",
            "query": "SSC UPSC Railway previous year solved papers book",
        },
        {
            "badge": "Test Prep",
            "title": "NEET / JEE & Competitive Exam Guidebooks",
            "desc": "NCERT-aligned MCQ banks, mock test booklets, and quick revision handbooks.",
            "cta": "View Study Guides →",
            "query": "NEET JEE objective NCERT solved papers book",
        },
    ],
    "Photo & Print": [
        {
            "badge": "Print Supply",
            "title": "Glossy A4 Photo Paper (180–210 GSM, 50/100 Sheets)",
            "desc": "Print crisp 300-DPI passport photo sheets at home or your cyber cafe at low cost per sheet.",
            "cta": "Check Photo Paper →",
            "query": "A4 glossy photo paper 180 gsm inkjet",
        },
        {
            "badge": "Cyber Cafe Gear",
            "title": "All-in-One InkTank Color Printer & Scanner",
            "desc": "Low-cost-per-page photo printing and high-speed document scanning for shops & students.",
            "cta": "Compare Printers →",
            "query": "all in one inktank color printer scanner wifi",
        },
    ],
    "Scan & PDF": [
        {
            "badge": "Desk Setup",
            "title": "Adjustable Mobile Overhead Stand for Crisp Document Scans",
            "desc": "Hold your phone steady above marksheets, notes, and IDs for blur-free shadow-free scans.",
            "cta": "View Stands →",
            "query": "overhead mobile phone holder desk stand document scan",
        },
        {
            "badge": "Print Supply",
            "title": "A4 Copier Paper & Heavy-Duty Document Folders",
            "desc": "Keep printed PDFs, marksheets, and exam admit cards organized cleanly.",
            "cta": "Browse Supplies →",
            "query": "A4 copier paper 75 gsm document folder",
        },
    ],
    "Career & Calc": [
        {
            "badge": "Typing Practice",
            "title": "Full-Size Tactile Wired Keyboard for 35 WPM Exam Prep",
            "desc": "Practice SSC CHSL / CGL DEST & RRB typing on a standard desktop-layout keyboard like real exam centers.",
            "cta": "See Keyboards →",
            "query": "full size wired usb keyboard tactile desktop",
        },
        {
            "badge": "Interview Prep",
            "title": "Aptitude, Reasoning & Interview Preparation Books",
            "desc": "Popular quantitative aptitude, verbal reasoning, and fresher interview guides.",
            "cta": "Browse Guides →",
            "query": "quantitative aptitude reasoning interview preparation book",
        },
    ],
    "Business & Tax": [
        {
            "badge": "Office Gear",
            "title": "Compact Laser / Thermal Invoice Printer for Small Shops",
            "desc": "Print fast GST bills, quotations, and monthly tax receipts effortlessly.",
            "cta": "Compare Printers →",
            "query": "laser printer small business invoice wifi",
        },
        {
            "badge": "Tax & Finance",
            "title": "Indian Income Tax, GST & Personal Finance Handbooks",
            "desc": "Understand HRA exemptions, GST filing basics, and tax-saving investments.",
            "cta": "View Finance Books →",
            "query": "income tax gst guide book india",
        },
    ],
}


def get_affiliates_for_tool(tool: dict) -> list[dict]:
    category = tool.get("category", "Exam & ID")
    raw_items = AFFILIATES_BY_CATEGORY.get(category, AFFILIATES_BY_CATEGORY["Exam & ID"])
    return [
        {
            "badge": item["badge"],
            "title": item["title"],
            "desc": item["desc"],
            "cta": item["cta"],
            "url": _amazon_search_url(item["query"]),
        }
        for item in raw_items
    ]
