"""
Future-ready extension endpoints for Payment Gateway (Razorpay) and AI Features.
Enabled cleanly as soon as RAZORPAY_KEY_ID / GEMINI_API_KEY are set in .env.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.config import settings
from app.db import get_active_backend
from app.security import enforce_rate_limit, verify_same_origin

router = APIRouter(prefix="/api", tags=["extensions"])


class AiHelperRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=600)


class CreateOrderRequest(BaseModel):
    plan_id: str = Field(..., pattern="^(cyber_cafe_monthly|ad_free_pass)$")


@router.get("/status")
async def api_status():
    return {
        "status": "ok",
        "db_backend": get_active_backend(),
        "payments_configured": bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET),
        "ai_configured": bool(settings.GEMINI_API_KEY),
    }


@router.post(
    "/ai/exam-helper",
    dependencies=[Depends(verify_same_origin), Depends(enforce_rate_limit)],
)
async def ai_exam_helper(payload: AiHelperRequest):
    """Placeholder endpoint ready for Gemini / Python AI integration."""
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="AI feature is not enabled yet. Set GEMINI_API_KEY in .env to activate.",
        )
    return {
        "received_prompt": payload.prompt,
        "message": "AI provider key detected — plug in your Gemini API client call here.",
    }


@router.post(
    "/payments/create-order",
    dependencies=[Depends(verify_same_origin), Depends(enforce_rate_limit)],
)
async def create_payment_order(payload: CreateOrderRequest):
    """Placeholder endpoint ready for Razorpay Pro/Cyber Cafe subscription checkout."""
    if not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET):
        raise HTTPException(
            status_code=503,
            detail="Payment gateway is not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.",
        )
    plan_prices = {
        "cyber_cafe_monthly": 4900,  # ₹49 in paise
        "ad_free_pass": 2900,        # ₹29 in paise
    }
    return {
        "plan_id": payload.plan_id,
        "amount_paise": plan_prices[payload.plan_id],
        "currency": "INR",
        "message": "Razorpay keys detected — connect razorpay.Client.order.create() here.",
    }
