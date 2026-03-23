from datetime import datetime
from typing import Dict

from fastapi import APIRouter, HTTPException

from ..schemas.ads import AdCreateRequest
from ..services.production.ads import generate_ad_lines
from ..services.ads.ad_engine import ADS_CATALOG, generate_ad_script, summarize_context
from ..services.storage.episode_store import (
    list_ads,
    load_script,
    load_ad_settings,
    save_ad_settings,
    save_ad,
    save_script,
)


router = APIRouter(tags=["ads"])


@router.get("/episodes/{episode_id}/ads")
async def episode_ads(episode_id: str) -> Dict:
    return {"episode_id": episode_id, "ads": list_ads(episode_id)}


@router.get("/ads/catalog")
async def ads_catalog() -> Dict:
    return {"ads": ADS_CATALOG}


@router.get("/episodes/{episode_id}/ad-settings")
async def get_ad_settings(episode_id: str) -> Dict:
    return load_ad_settings(episode_id)


@router.post("/episodes/{episode_id}/ad-settings")
async def update_ad_settings(episode_id: str, payload: Dict):
    saved = save_ad_settings(episode_id, payload)
    return saved


@router.post("/episodes/{episode_id}/ads")
async def create_ad(episode_id: str, payload: AdCreateRequest):
    duration = payload.duration_seconds
    if duration not in (15, 20, 30):
        raise HTTPException(status_code=400, detail="duration_seconds must be 15, 20, or 30")

    script_context = load_script(episode_id).get("script", [])
    context_summary = summarize_context(script_context)

    announcer_override = payload.announcer_key or ("announcer_female" if duration == 15 else "announcer_male")

    if payload.label and payload.label.lower() in ADS_CATALOG:
        lines = generate_ad_script(
            product_key=payload.label.lower(),
            announcer=announcer_override,
            episode_context=context_summary,
            duration_seconds=duration,
        )
    else:
        lines = generate_ad_lines(
            sponsor=payload.sponsor,
            product=payload.product,
            offer=payload.offer,
            cta=payload.cta,
            duration_seconds=duration,
            tone=payload.tone,
        )
    ad_record = save_ad(
        episode_id,
        {
            "label": payload.label or f"{duration}s - {payload.sponsor}",
            "sponsor": payload.sponsor,
            "product": payload.product,
            "offer": payload.offer,
            "cta": payload.cta,
            "tone": payload.tone,
            "duration_seconds": duration,
            "script": lines,
            "created_at": datetime.now().isoformat(),
            "announcer_key": announcer_override,
        },
    )

    updated_script = None
    if payload.insert_into_script:
        script_data = load_script(episode_id)
        script = script_data.get("script", [])
        insert_at = payload.line_index if payload.line_index is not None else len(script)
        if insert_at < 0 or insert_at > len(script):
            insert_at = len(script)
        # Insert ad lines
        script[insert_at:insert_at] = lines
        # Reindex
        for idx, line in enumerate(script, start=1):
            line["line_number"] = idx
        save_script(episode_id, script)
        updated_script = script

    response = {"status": "created", "ad": ad_record}
    if updated_script is not None:
        response["updated_script"] = updated_script
    return response
