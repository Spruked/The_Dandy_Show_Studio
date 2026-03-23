from pathlib import Path
from typing import Dict

from fastapi import APIRouter, HTTPException

from ..core.paths import PROJECT_ROOT
from ..core.settings import load_project_config
from ..services.social.package_builder import export_social_package
from ..services.storage.episode_store import load_episode_detail, load_media_cues, load_asset


router = APIRouter(tags=["social"])


@router.post("/episodes/{episode_id}/social-package")
async def create_social_package_plan(episode_id: str) -> Dict:
    detail = load_episode_detail(episode_id)
    if not detail.get("config") and not detail.get("script"):
        raise HTTPException(status_code=404, detail="Episode not found")

    config = load_project_config()
    social_root = Path(config.get("social", {}).get("generated_root", "./social/generated"))
    if not social_root.is_absolute():
        social_root = (PROJECT_ROOT / social_root).resolve()
    destination = social_root / episode_id
    title = detail.get("config", {}).get("title") or episode_id
    topic = detail.get("config", {}).get("topic") or title
    audio_path = PROJECT_ROOT / "episodes" / episode_id / "audio.mp3"
    if not audio_path.exists():
        raise HTTPException(status_code=400, detail="Audio not found. Run production first.")

    script_lines = detail.get("script", [])
    script_text = "\n".join(f"{line.get('speaker', 'speaker')}: {line.get('text', '')}" for line in script_lines)
    media_cues_payload = load_media_cues(episode_id)
    resolved_cues = []
    for cue in media_cues_payload.get("cues", []):
        asset = load_asset(episode_id, cue.get("asset_id", ""))
        resolved_cues.append({**cue, "asset": asset or {}})
    plan = export_social_package(
        episode_id=episode_id,
        title=title,
        topic=topic,
        script_text=script_text,
        script_lines=script_lines,
        audio_path=audio_path,
        destination=destination,
        sponsor_text=config.get("social", {}).get("default_disclosure_text", "Sponsored"),
        media_cues=resolved_cues,
    )
    return {
        "status": "exported",
        "episode_id": episode_id,
        "destination": str(destination),
        "package": plan,
    }
