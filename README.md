# Phil and Jim Dandy Show Studio

Private internal studio (one-operator) for episode generation, ad insertion, production, and social export.

## Stack (locked)
- Frontend: React 18 + Vite 5 + Tailwind
- Backend: FastAPI
- Audio/production: FFmpeg + TTS services (Kokoro/Edge), SKG personalities

## App surface (tabs)
- **Episode Generation**: create episodes (30–45 min slider), generate/ edit scripts, produce audio, export, versions, feedback, assets + media cues.
- **Ad Generation**: catalog + manual ads, announcer voices (intro/ad1/ad2/outro), min 2 ads (3 if >40m), auto-normalized to ~18s.
- **Social Media**: trigger social package export; final audio link.
- **System Monitoring**: health/config summary (voices, stack locks).

## Run locally
1) Backend  
   ```bash
   cd backend
   python main.py
   # serves at http://127.0.0.1:8000
   ```
2) Frontend  
   ```bash
   cd frontend
   npm install
   npm run dev
   # http://localhost:5173 (proxy to :8000)
   ```

## Build
```bash
cd frontend
npm run build   # outputs to frontend/dist
```

## Notes
- SKG baselines: `phil_dandy_skg.py`, `Jim_dandy_skg.py` at repo root.
- Episodes and generated assets are stored under `episodes/`.
- Logs live under `logs/` (ignored); staging outputs under `staging/` (ignored).
- Legacy frontend kept at `frontend_old_YYYYMMDD/` if needed; current app in `frontend/`.
