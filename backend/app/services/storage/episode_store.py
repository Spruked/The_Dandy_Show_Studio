import json
import shutil
import uuid
from datetime import datetime
from pathlib import Path
from typing import IO
from typing import Any, Dict, List, Optional

from ...core.paths import EPISODES_ROOT


DRAFTS_ROOT = EPISODES_ROOT / ".drafts"
JOBS_ROOT = DRAFTS_ROOT / "jobs"


def ensure_storage_roots() -> None:
    for path in (EPISODES_ROOT, DRAFTS_ROOT, JOBS_ROOT):
        path.mkdir(parents=True, exist_ok=True)


def episode_dir(episode_id: str) -> Path:
    ensure_storage_roots()
    path = EPISODES_ROOT / episode_id
    path.mkdir(parents=True, exist_ok=True)
    return path


def script_versions_dir(episode_id: str) -> Path:
    path = episode_dir(episode_id) / "script_versions"
    path.mkdir(parents=True, exist_ok=True)
    return path


def assets_dir(episode_id: str) -> Path:
    path = episode_dir(episode_id) / "assets"
    path.mkdir(parents=True, exist_ok=True)
    return path


def asset_metadata_dir(episode_id: str) -> Path:
    path = assets_dir(episode_id) / "_meta"
    path.mkdir(parents=True, exist_ok=True)
    return path


def ads_dir(episode_id: str) -> Path:
    path = episode_dir(episode_id) / "ads"
    path.mkdir(parents=True, exist_ok=True)
    return path


def media_cues_path(episode_id: str) -> Path:
    return episode_dir(episode_id) / "media_cues.json"


def ad_settings_path(episode_id: str) -> Path:
    return episode_dir(episode_id) / "ad_settings.json"


def save_json(path: Path, payload: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def load_json(path: Path) -> Optional[Dict[str, Any]]:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _sanitize_name(name: str) -> str:
    cleaned = "".join(char if char.isalnum() or char in (".", "-", "_") else "_" for char in name.strip())
    return cleaned or "uploaded_file"


def _infer_asset_type(filename: str, content_type: str = "") -> str:
    suffix = Path(filename).suffix.lower()
    if content_type.startswith("image/") or suffix in {".png", ".jpg", ".jpeg", ".webp", ".gif"}:
        return "image"
    if suffix in {".txt", ".md", ".json", ".csv", ".html", ".htm"}:
        return "document"
    if suffix in {".pdf", ".doc", ".docx", ".rtf"}:
        return "document"
    if suffix in {".mp3", ".wav", ".m4a"}:
        return "audio"
    if suffix in {".mp4", ".mov", ".webm"}:
        return "video"
    return "file"


def _extract_text_preview(stored_path: Path, asset_type: str) -> str:
    if asset_type != "document":
        return ""
    suffix = stored_path.suffix.lower()
    if suffix not in {".txt", ".md", ".json", ".csv", ".html", ".htm"}:
        return ""
    try:
        text = stored_path.read_text(encoding="utf-8", errors="ignore")
        return " ".join(text.split())[:4000]
    except Exception:
        return ""


def save_asset_upload(
    episode_id: str,
    *,
    filename: str,
    content_type: str,
    file_stream: IO[bytes],
    label: str = "",
    description: str = "",
    role: str = "source",
) -> Dict[str, Any]:
    episode_assets_dir = assets_dir(episode_id)
    asset_id = f"asset_{uuid.uuid4().hex[:12]}"
    safe_name = _sanitize_name(filename)
    stored_name = f"{asset_id}_{safe_name}"
    stored_path = episode_assets_dir / stored_name

    with stored_path.open("wb") as destination:
        shutil.copyfileobj(file_stream, destination)

    asset_type = _infer_asset_type(filename, content_type)
    extracted_text = _extract_text_preview(stored_path, asset_type)
    metadata = {
        "asset_id": asset_id,
        "episode_id": episode_id,
        "original_name": filename,
        "stored_name": stored_name,
        "stored_path": str(stored_path),
        "content_type": content_type or "application/octet-stream",
        "asset_type": asset_type,
        "label": label,
        "description": description,
        "role": role,
        "uploaded_at": datetime.now().isoformat(),
        "extracted_text_preview": extracted_text,
    }
    save_json(asset_metadata_dir(episode_id) / f"{asset_id}.json", metadata)
    return metadata


def list_assets(episode_id: str) -> List[Dict[str, Any]]:
    directory = asset_metadata_dir(episode_id)
    assets: List[Dict[str, Any]] = []
    for path in sorted(directory.glob("asset_*.json")):
        payload = load_json(path)
        if payload:
            assets.append(payload)
    return assets


def load_asset(episode_id: str, asset_id: str) -> Optional[Dict[str, Any]]:
    return load_json(asset_metadata_dir(episode_id) / f"{asset_id}.json")


def save_media_cues(episode_id: str, cues: List[Dict[str, Any]]) -> Dict[str, Any]:
    payload = {
        "episode_id": episode_id,
        "updated_at": datetime.now().isoformat(),
        "cues": cues,
    }
    save_json(media_cues_path(episode_id), payload)
    return payload


def load_media_cues(episode_id: str) -> Dict[str, Any]:
    payload = load_json(media_cues_path(episode_id))
    if payload:
        return payload
    return {"episode_id": episode_id, "updated_at": None, "cues": []}


def append_media_cue(episode_id: str, cue: Dict[str, Any]) -> Dict[str, Any]:
    payload = load_media_cues(episode_id)
    cues = payload.get("cues", [])
    cue_record = {
        "cue_id": cue.get("cue_id") or f"cue_{uuid.uuid4().hex[:10]}",
        "asset_id": cue.get("asset_id"),
        "line_number": cue.get("line_number"),
        "start_seconds": cue.get("start_seconds"),
        "end_seconds": cue.get("end_seconds"),
        "display_label": cue.get("display_label", ""),
        "notes": cue.get("notes", ""),
    }
    cues.append(cue_record)
    return save_media_cues(episode_id, cues)


def save_ad_settings(episode_id: str, settings: Dict[str, Any]) -> Dict[str, Any]:
    payload = {"episode_id": episode_id, **settings, "updated_at": datetime.now().isoformat()}
    save_json(ad_settings_path(episode_id), payload)
    return payload


def load_ad_settings(episode_id: str) -> Dict[str, Any]:
    return load_json(ad_settings_path(episode_id)) or {}


def save_ad(episode_id: str, ad_payload: Dict[str, Any]) -> Dict[str, Any]:
    ads_path = ads_dir(episode_id)
    ad_id = ad_payload.get("ad_id") or f"ad_{uuid.uuid4().hex[:8]}"
    payload = {
        "ad_id": ad_id,
        "episode_id": episode_id,
        **ad_payload,
    }
    save_json(ads_path / f"{ad_id}.json", payload)
    return payload


def list_ads(episode_id: str) -> List[Dict[str, Any]]:
    directory = ads_dir(episode_id)
    ads: List[Dict[str, Any]] = []
    for path in sorted(directory.glob("ad_*.json")):
        payload = load_json(path)
        if payload:
            ads.append(payload)
    return ads


def build_source_context(episode_id: str) -> str:
    parts: List[str] = []
    for asset in list_assets(episode_id):
        role = asset.get("role", "source")
        label = asset.get("label") or asset.get("original_name", "")
        description = asset.get("description", "")
        preview = asset.get("extracted_text_preview", "")
        if asset.get("asset_type") == "image":
            image_line = f"Image asset: {label}."
            if description:
                image_line += f" Description: {description}"
            parts.append(image_line.strip())
            continue
        context_bits = [bit for bit in [f"{role}: {label}".strip(), description, preview] if bit]
        if context_bits:
            parts.append(" | ".join(context_bits))
    return "\n".join(parts[:8])


def create_episode_draft(payload: Dict[str, Any], job_id: str) -> Dict[str, Any]:
    ensure_storage_roots()
    created_at = datetime.now().isoformat()
    episode_id = payload["episode_id"]
    ep_dir = episode_dir(episode_id)

    draft = {
        "job_id": job_id,
        "episode_id": episode_id,
        "created_at": created_at,
        "updated_at": created_at,
        "status": "draft_created",
        "config": payload,
    }
    save_json(DRAFTS_ROOT / f"{episode_id}.json", draft)
    save_json(JOBS_ROOT / f"{job_id}.json", {"job_id": job_id, "episode_id": episode_id})
    save_json(ep_dir / "config.json", payload)
    save_json(ep_dir / "status.json", {"status": "draft_created", "updated_at": created_at})
    return draft


def load_job(job_id: str) -> Optional[Dict[str, Any]]:
    return load_json(JOBS_ROOT / f"{job_id}.json")


def load_draft(episode_id: str) -> Optional[Dict[str, Any]]:
    return load_json(DRAFTS_ROOT / f"{episode_id}.json")


def save_script(episode_id: str, script: List[Dict[str, Any]]) -> None:
    ep_dir = episode_dir(episode_id)
    timestamp = datetime.now().isoformat()
    save_json(ep_dir / "script.json", {"episode_id": episode_id, "updated_at": timestamp, "script": script})
    save_json(ep_dir / "status.json", {"status": "script_ready", "updated_at": timestamp})
    save_script_version(episode_id, script)


def load_script(episode_id: str) -> Dict[str, Any]:
    ep_dir = episode_dir(episode_id)
    script_data = load_json(ep_dir / "script.json")
    if script_data:
        return script_data
    return {"episode_id": episode_id, "script": [], "updated_at": None}


def save_script_version(episode_id: str, script: List[Dict[str, Any]]) -> Dict[str, Any]:
    versions = list_script_versions(episode_id)
    version_number = len(versions) + 1
    payload = {
        "version": version_number,
        "saved_at": datetime.now().isoformat(),
        "script": script,
        "word_count": sum(len(line.get("text", "").split()) for line in script),
    }
    save_json(script_versions_dir(episode_id) / f"version_{version_number:03d}.json", payload)
    return payload


def list_script_versions(episode_id: str) -> List[Dict[str, Any]]:
    directory = script_versions_dir(episode_id)
    versions: List[Dict[str, Any]] = []
    for path in sorted(directory.glob("version_*.json")):
        payload = load_json(path)
        if payload:
            versions.append(payload)
    return versions


def load_script_version(episode_id: str, version: int) -> Optional[Dict[str, Any]]:
    return load_json(script_versions_dir(episode_id) / f"version_{version:03d}.json")


def save_feedback(episode_id: str, feedback: str) -> Dict[str, Any]:
    payload = {
        "episode_id": episode_id,
        "feedback": feedback,
        "saved_at": datetime.now().isoformat(),
    }
    save_json(episode_dir(episode_id) / "customer_feedback.json", payload)
    return payload


def load_feedback(episode_id: str) -> Optional[Dict[str, Any]]:
    return load_json(episode_dir(episode_id) / "customer_feedback.json")


def load_episode_detail(episode_id: str) -> Dict[str, Any]:
    ep_dir = episode_dir(episode_id)
    config = load_json(ep_dir / "config.json") or {}
    status = load_json(ep_dir / "status.json") or {}
    script = load_json(ep_dir / "script.json") or {"script": []}
    feedback = load_feedback(episode_id)
    production = load_json(ep_dir / "production_result.json") or {}
    audio_path = production.get("audio_file") or status.get("audio_file")
    assets = list_assets(episode_id)
    media_cues = load_media_cues(episode_id)
    ads = list_ads(episode_id)
    ad_settings = load_ad_settings(episode_id)
    return {
        "episode_id": episode_id,
        "config": config,
        "status": status.get("status", "new"),
        "updated_at": status.get("updated_at"),
        "script": script.get("script", []),
        "feedback": feedback.get("feedback") if feedback else None,
        "line_count": len(script.get("script", [])),
        "audio": audio_path,
        "has_audio": bool(audio_path and Path(audio_path).exists()),
        "production_mode": status.get("production_mode"),
        "assets": assets,
        "assets_count": len(assets),
        "media_cues": media_cues.get("cues", []),
        "media_cues_count": len(media_cues.get("cues", [])),
        "ads": ads,
        "ads_count": len(ads),
        "ad_settings": ad_settings,
    }


def list_episode_summaries() -> List[Dict[str, Any]]:
    ensure_storage_roots()
    episodes: List[Dict[str, Any]] = []
    for path in sorted(EPISODES_ROOT.iterdir()):
        if not path.is_dir() or path.name.startswith("."):
            continue
        config = load_json(path / "config.json") or {}
        status = load_json(path / "status.json") or {}
        script = load_json(path / "script.json") or {"script": []}
        production = load_json(path / "production_result.json") or {}
        audio_path = production.get("audio_file") or status.get("audio_file")
        assets = list_assets(path.name)
        media_cues = load_media_cues(path.name)
        ads = list_ads(path.name)
        ad_settings = load_ad_settings(path.name)
        episodes.append(
            {
                "episode_id": path.name,
                "title": config.get("title") or path.name,
                "topic": config.get("topic", ""),
                "status": status.get("status", "new"),
                "updated_at": status.get("updated_at"),
                "has_script": bool(script.get("script")),
                "line_count": len(script.get("script", [])),
                "has_audio": bool(audio_path and Path(audio_path).exists()),
                "production_mode": status.get("production_mode"),
                "assets_count": len(assets),
                "media_cues_count": len(media_cues.get("cues", [])),
                "ads_count": len(ads),
                "ad_settings": ad_settings,
            }
        )
    return episodes
