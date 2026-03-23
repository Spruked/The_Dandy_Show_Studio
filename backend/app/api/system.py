from pathlib import Path
from typing import Dict

from fastapi import APIRouter

from ..core.paths import PROJECT_ROOT
from ..core.settings import load_project_config, load_voices_config
from ..services.tts.kokoro_wrapper import get_tts_runtime


router = APIRouter(tags=["system"])


@router.get("/health")
async def health() -> Dict:
    config = load_project_config()
    return {
        "status": "healthy",
        "project_root": str(PROJECT_ROOT),
        "mode": config.get("project", {}).get("mode", "unknown"),
        "dashboard_reference": config.get("dashboard", {}).get("ui_reference_source"),
        "tts_runtime": get_tts_runtime(),
    }


@router.get("/system/config-summary")
async def config_summary() -> Dict:
    config = load_project_config()
    voices = load_voices_config()
    return {
        "project": config.get("project", {}),
        "dashboard": config.get("dashboard", {}),
        "tts": config.get("tts", {}),
        "voice_keys": sorted(list(voices.keys())),
    }


@router.get("/voices")
async def voices() -> Dict:
    voices_config = load_voices_config()
    kokoro = []
    edge = []
    for speaker, info in voices_config.items():
        primary_engine = info.get("primary_engine")
        primary_voice = info.get("primary_voice")
        fallback_engine = info.get("fallback_engine")
        fallback_voice = info.get("fallback_voice")

        if primary_engine == "kokoro" and primary_voice:
            kokoro.append({"id": primary_voice, "speaker": speaker, "path": primary_voice})
        if primary_engine == "edge" and primary_voice:
            edge.append({"voice": primary_voice, "speaker": speaker})
        if fallback_engine == "edge" and fallback_voice:
            edge.append({"voice": fallback_voice, "speaker": speaker})

    return {"kokoro": kokoro, "edge": edge, "source": "config/voices.json"}
