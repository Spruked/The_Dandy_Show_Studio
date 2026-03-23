from datetime import datetime
from pathlib import Path
import re
from typing import Dict, List, Optional
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query, Body
from pydantic import BaseModel
from pydub import AudioSegment

from ..core.paths import PROJECT_ROOT
from ..schemas.episode import EpisodeCreateRequest
from ..services.production import MergedDandyPodcastWorker
from ..services.social.package_builder import export_social_package
from ..services.production.script_seed import generate_seed_script
from ..services.ads.ad_engine import ADS_CATALOG, generate_ad_script, summarize_context
from ..services.storage.episode_store import (
    build_source_context,
    create_episode_draft,
    episode_dir,
    load_draft,
    load_job,
    load_script,
    load_script_version,
    list_script_versions,
    load_episode_detail,
    load_asset,
    load_media_cues,
    save_json,
    save_feedback,
    save_script,
)


router = APIRouter(tags=["production"])
_WORKER: MergedDandyPodcastWorker | None = None


class EditScriptRequest(BaseModel):
    episode_id: str
    edit_type: str
    line_index: Optional[int] = None
    new_content: Optional[Dict] = None
    new_order: Optional[List[int]] = None
    tone_adjustment: Optional[str] = None
    expansion_words: Optional[int] = None


def _reindex(script: List[Dict]) -> List[Dict]:
    for idx, line in enumerate(script, start=1):
        line["line_number"] = idx
    return script


def _sanitize_script_text(text: str) -> str:
    cleaned = str(text or "").strip()
    cleaned = re.sub(r"^(phil|jim|host|guest|narrator|both|speaker)\s*[:\-]\s*", "", cleaned, flags=re.IGNORECASE).strip()
    return cleaned


def _sanitize_script_line(line: Dict) -> Dict:
    payload = dict(line)
    payload["text"] = _sanitize_script_text(payload.get("text", ""))
    return payload


def _sanitize_script(script: List[Dict]) -> List[Dict]:
    return [_sanitize_script_line(line) for line in script]


def _validate_runtime_or_raise(script: List[Dict], min_minutes: float = 30.0, max_minutes: float = 45.0) -> None:
    est = _estimate_minutes(script)
    if est < min_minutes or est > max_minutes:
        raise HTTPException(status_code=400, detail=f"Episode must be between {min_minutes:.0f} and {max_minutes:.0f} minutes (current ~{est:.1f}m)")


def _script_as_text(script: List[Dict]) -> str:
    lines = []
    for line in script:
        speaker = str(line.get("speaker", "speaker")).upper()
        text = line.get("text", "")
        lines.append(f"{speaker}: {text}")
    return "\n".join(lines)


def _script_as_srt(script: List[Dict]) -> str:
    rows = []
    for idx, line in enumerate(script, start=1):
        start_seconds = (idx - 1) * 4
        end_seconds = start_seconds + 4
        start = f"00:00:{start_seconds:02d},000"
        end = f"00:00:{end_seconds:02d},000"
        speaker = str(line.get("speaker", "speaker")).upper()
        text = line.get("text", "")
        rows.append(f"{idx}\n{start} --> {end}\n{speaker}: {text}\n")
    return "\n".join(rows)


def _create_placeholder_audio(episode_id: str, script: List[Dict]) -> Path:
    target_dir = episode_dir(episode_id)
    output_path = target_dir / "audio.mp3"
    word_count = max(1, sum(len(line.get("text", "").split()) for line in script))
    duration_ms = max(5000, min(60000, word_count * 350))
    AudioSegment.silent(duration=duration_ms).export(output_path, format="mp3")
    return output_path


def _estimate_minutes(script: List[Dict], wpm: int = 160) -> float:
    words = sum(len(line.get("text", "").split()) for line in script)
    return words / float(wpm)


def _expand_script(script: List[Dict], target_min: float) -> List[Dict]:
    # Add short elaboration lines until reaching target_min
    additions: List[Dict] = []
    base_line = {
        "speaker": "phil",
        "text": "Let's dig a little deeper on that point for clarity.",
        "emotion": "curious",
        "pause_after": 0.4,
    }
    toggle = ["phil", "jim"]
    idx = 0
    working = list(script)
    while _estimate_minutes(working) < target_min and idx < 12:
        speaker = toggle[idx % 2]
        additions.append({**base_line, "speaker": speaker})
        idx += 1
        working.extend(additions[-1:])
    return _reindex(working)


def _trim_script(script: List[Dict], target_max: float) -> List[Dict]:
    working = list(script)
    while working and _estimate_minutes(working) > target_max and len(working) > 8:
        working.pop()
    return _reindex(working)


def _enforce_ads_and_structure(script: List[Dict], ads: List[Dict], ad_settings: Dict | None = None) -> List[Dict]:
    if len(script) < 4:
        return script
    ad_settings = ad_settings or {}
    required_ads = 2
    est_minutes = _estimate_minutes(script)
    if est_minutes > 40:
        required_ads = 3

    # Ensure at least two ads exist
    def fallback_ad(idx: int) -> List[Dict]:
        key = list(ADS_CATALOG.keys())[idx % len(ADS_CATALOG)]
        announcer = ad_settings.get(f"ad{idx+1}_announcer") or ("announcer_female" if idx == 0 else "announcer_male")
        return generate_ad_script(key, announcer, summarize_context(script), duration_seconds=20)

    def pick_announcer_for_record(idx: int, default_key: str) -> str:
        return (
            ad_settings.get(f"ad{idx+1}_announcer")
            or ads[idx].get("announcer_key")
            or default_key
        )

    ad1 = ads[0]["script"] if len(ads) > 0 else fallback_ad(0)
    ad2 = ads[1]["script"] if len(ads) > 1 else fallback_ad(1)
    ad3 = ads[2]["script"] if len(ads) > 2 else fallback_ad(2) if required_ads >= 3 else []

    seg_len = max(1, len(script) // 4)
    segments = [
        script[0:seg_len],
        script[seg_len : seg_len * 2],
        script[seg_len * 2 : seg_len * 3],
        script[seg_len * 3 :],
    ]

    assembled: List[Dict] = []
    intro_voice = ad_settings.get("intro_announcer", "announcer_male")
    outro_voice = ad_settings.get("outro_announcer", "announcer_female")
    assembled.append(
        {"speaker": intro_voice, "text": "Welcome to the Phil and Jim Dandy Show.", "emotion": "confident", "pause_after": 0.6}
    )
    assembled.extend(segments[0])
    assembled.extend(segments[1])
    ad1_speaker = pick_announcer_for_record(0, "announcer_female")
    assembled.extend([{**l, "speaker": ad1_speaker} for l in ad1])
    assembled.extend(segments[2])
    ad2_speaker = pick_announcer_for_record(1, "announcer_male")
    assembled.extend([{**l, "speaker": ad2_speaker} for l in ad2])
    assembled.extend(segments[3])
    if required_ads >= 3 and ad3:
        ad3_speaker = pick_announcer_for_record(2, "announcer_male")
        assembled.extend([{**l, "speaker": ad3_speaker} for l in ad3])
    assembled.append(
        {"speaker": outro_voice, "text": "Thanks for listening. Catch us next episode.", "emotion": "warm", "pause_after": 0.6}
    )
    for idx, line in enumerate(assembled, start=1):
        line["line_number"] = idx
    return assembled


def _get_worker() -> MergedDandyPodcastWorker:
    global _WORKER
    if _WORKER is None:
        _WORKER = MergedDandyPodcastWorker(PROJECT_ROOT)
    return _WORKER


@router.post("/episodes/create")
async def create_episode(payload: EpisodeCreateRequest):
    job_id = f"job_{payload.episode_id}_{uuid4().hex[:8]}"
    draft = create_episode_draft(payload.model_dump(), job_id)
    return {
        "message": "Episode draft created",
        "job_id": job_id,
        "episode_id": payload.episode_id,
        "status": draft["status"],
        "config": draft["config"],
    }


@router.post("/episodes/generate-script")
async def generate_script(
    job_id: str = Query(...),
    payload: Dict | None = Body(default=None),
):
    job = load_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    draft = load_draft(job["episode_id"])
    if not draft:
        raise HTTPException(status_code=404, detail="Episode draft not found")

    generation_config = dict(draft["config"])
    if payload and payload.get("personality_settings"):
        generation_config["personality_settings"] = payload["personality_settings"]
    generation_config["source_context"] = build_source_context(job["episode_id"])
    # Default to ~150 wpm toward a 40-minute optimal length when not provided
    if not generation_config.get("target_word_count"):
        target_duration = generation_config.get("target_duration") or 2400
        generation_config["target_word_count"] = int((target_duration / 60) * 150)

    try:
        script = _get_worker().generate_script(generation_config)
    except Exception:
        script = generate_seed_script(generation_config)
    script = _sanitize_script(script)
    save_script(job["episode_id"], script)
    return {
        "status": "script_ready",
        "job_id": job_id,
        "episode_id": job["episode_id"],
        "script": script,
        "word_count": sum(len(line["text"].split()) for line in script),
    }


@router.post("/episodes/produce")
async def produce_episode(
    job_id: str = Query(...),
    payload: Dict | None = Body(default=None),
):
    job = load_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    detail = load_episode_detail(job["episode_id"])
    script = detail.get("script", [])
    if not script:
        raise HTTPException(status_code=400, detail="No script found. Generate script first.")
    script = _sanitize_script(script)
    # enforce duration bounds before structuring
    est = _estimate_minutes(script)
    if est < 30:
        script = _expand_script(script, 30.0)
    est = _estimate_minutes(script)
    if est > 45:
        script = _trim_script(script, 45.0)
    est = _estimate_minutes(script)
    if est < 30 or est > 45:
        raise HTTPException(status_code=400, detail="Episode must be between 30 and 45 minutes after normalization.")

    # enforce announcer + ads structure with minimum two ad breaks (3 if >40 min)
    script = _enforce_ads_and_structure(script, detail.get("ads", []), detail.get("ad_settings"))

    title = detail.get("config", {}).get("title") or job["episode_id"]
    topic = detail.get("config", {}).get("topic") or title
    script_text = _script_as_text(script)
    production_result = None
    personality_settings = (payload or {}).get("personality_settings") if payload else None
    voice_settings = (payload or {}) if payload else {}

    worker = _get_worker()
    if personality_settings:
        try:
            worker._apply_personality_settings(personality_settings)  # type: ignore[attr-defined]
        except Exception:
            pass

    try:
        production_result = worker.produce_episode(
            episode_id=job["episode_id"],
            title=title,
            topic=topic,
            script_lines=script,
        )
        audio_path = Path(production_result["audio_file"])
        production_mode = "worker"
    except Exception as exc:
        audio_path = _create_placeholder_audio(job["episode_id"], script)
        production_mode = "placeholder_fallback"
        production_result = {
            "episode_id": job["episode_id"],
            "audio_file": str(audio_path),
            "transcript": script,
            "metadata": {
                "warning": str(exc),
                "processing": {"processing_chain": "placeholder_fallback"},
            },
        }

    produced_at = datetime.now().isoformat()
    save_json(
        episode_dir(job["episode_id"]) / "status.json",
        {
            "status": "produced",
            "updated_at": produced_at,
        "production_mode": production_mode,
        "audio_file": str(audio_path),
        "personality_settings": personality_settings,
        "voice_settings": voice_settings,
    },
    )
    save_json(
        episode_dir(job["episode_id"]) / "production_result.json",
        production_result,
    )
    social_destination = (PROJECT_ROOT / "social" / "generated" / job["episode_id"]).resolve()
    resolved_cues = []
    for cue in load_media_cues(job["episode_id"]).get("cues", []):
        asset = load_asset(job["episode_id"], cue.get("asset_id", ""))
        resolved_cues.append({**cue, "asset": asset or {}})

    social = export_social_package(
        episode_id=job["episode_id"],
        title=title,
        topic=topic,
        script_text=script_text,
        script_lines=script,
        audio_path=audio_path,
        destination=social_destination,
        sponsor_text="Sponsored",
        media_cues=resolved_cues,
    )

    return {
        "status": "produced",
        "job_id": job_id,
        "episode_id": job["episode_id"],
        "message": "Production created audio and triggered social export.",
        "produced_at": produced_at,
        "production_mode": production_mode,
        "audio": str(audio_path),
        "production": production_result,
        "social": social,
    }


@router.post("/episodes/edit-script")
async def edit_script(payload: EditScriptRequest):
    script_data = load_script(payload.episode_id)
    script = script_data.get("script", [])

    if payload.edit_type == "modify_line":
        if payload.line_index is None or payload.line_index >= len(script):
            raise HTTPException(status_code=400, detail="Invalid line index")
        if not payload.new_content:
            raise HTTPException(status_code=400, detail="new_content is required")
        script[payload.line_index] = _sanitize_script_line(payload.new_content)
        script = _reindex(script)
    elif payload.edit_type == "add_line":
        new_line = payload.new_content or {"speaker": "phil", "text": "", "emotion": "neutral", "pause_after": 0.5}
        new_line = _sanitize_script_line(new_line)
        insert_at = payload.line_index if payload.line_index is not None else len(script)
        script.insert(insert_at, new_line)
        script = _reindex(script)
    elif payload.edit_type == "remove_line":
        if payload.line_index is None or payload.line_index >= len(script):
            raise HTTPException(status_code=400, detail="Invalid line index")
        script.pop(payload.line_index)
        script = _reindex(script)
    elif payload.edit_type == "reorder_lines":
        if not payload.new_order:
            raise HTTPException(status_code=400, detail="new_order is required")
        script = [script[i] for i in payload.new_order if 0 <= i < len(script)]
        script = _reindex(script)
    elif payload.edit_type == "expand_script":
        addition = {
            "speaker": "phil",
            "text": "This expanded section is a placeholder for the next production import step.",
            "emotion": "warm",
            "pause_after": 0.5,
        }
        script.append(addition)
        script = _reindex(script)
    elif payload.edit_type == "adjust_tone":
        tone = payload.tone_adjustment or "adjusted"
        for line in script:
            line["emotion"] = tone
    else:
        raise HTTPException(status_code=400, detail="Unsupported edit_type in shell stage")

    script = _sanitize_script(script)
    save_script(payload.episode_id, script)
    return {
        "status": "script_ready",
        "episode_id": payload.episode_id,
        "updated_script": script,
        "line_count": len(script),
    }


@router.get("/episodes/{episode_id}/script-versions")
async def script_versions(episode_id: str):
    versions = list_script_versions(episode_id)
    return {
        "episode_id": episode_id,
        "versions": [
            {
                "version": item["version"],
                "saved_at": item["saved_at"],
                "word_count": item["word_count"],
                "preview": item["script"][0]["text"][:80] if item["script"] else "",
            }
            for item in versions
        ],
    }


@router.post("/episodes/{episode_id}/rollback")
async def rollback_script(episode_id: str, version: int = Query(...)):
    payload = load_script_version(episode_id, version)
    if not payload:
        raise HTTPException(status_code=404, detail="Version not found")
    save_script(episode_id, payload.get("script", []))
    return {
        "status": "rolled_back",
        "episode_id": episode_id,
        "version": version,
        "script": payload.get("script", []),
    }


@router.post("/episodes/{episode_id}/customer-feedback")
async def customer_feedback(episode_id: str, payload: Dict):
    feedback = str(payload.get("feedback", "")).strip()
    if not feedback:
        raise HTTPException(status_code=400, detail="feedback is required")
    saved = save_feedback(episode_id, feedback)
    return {
        "status": "feedback_recorded",
        "episode_id": episode_id,
        "feedback": saved["feedback"],
        "saved_at": saved["saved_at"],
    }


@router.get("/episodes/{episode_id}/export")
async def export_episode(episode_id: str, format: str = Query("json")):
    detail = load_episode_detail(episode_id)
    script = detail.get("script", [])
    if format == "json":
        return detail
    if format == "txt":
        return {"episode_id": episode_id, "format": "txt", "content": _script_as_text(script)}
    if format == "srt":
        return {"episode_id": episode_id, "format": "srt", "content": _script_as_srt(script)}
    raise HTTPException(status_code=400, detail="Unsupported export format")


@router.get("/audio/{episode_id}/final.mp3")
async def final_audio(episode_id: str):
    from fastapi.responses import FileResponse

    audio_path = episode_dir(episode_id) / "audio.mp3"
    if not audio_path.exists():
        raise HTTPException(status_code=404, detail="Audio not found")
    return FileResponse(audio_path, media_type="audio/mpeg", filename=f"{episode_id}_final.mp3")


@router.post("/produce")
async def legacy_produce(payload: EpisodeCreateRequest):
    created = await create_episode(payload)
    return {
        "message": "Legacy produce compatibility route created a draft only.",
        "job_id": created["job_id"],
        "episode_id": created["episode_id"],
        "status": "draft_created",
    }
