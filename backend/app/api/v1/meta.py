from fastapi import APIRouter

from app.services.voices import DEFAULT_VOICE, VOICES, Voice

router = APIRouter(tags=["meta"])


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/voices")
async def voices() -> dict[str, str | list[Voice]]:
    return {"default": DEFAULT_VOICE, "voices": VOICES}


@router.get("/features")
async def features() -> dict[str, bool]:
    return {"quick_listen": False, "accounts": False}
