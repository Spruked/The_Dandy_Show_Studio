# Project Structure

Active merge destination for the final private Dandy studio build.

## Current root baseline
- `phil_dandy_skg.py`
- `Jim_dandy_skg.py`

These two files remain at the project root as the canonical starting Phil and Jim personalities.

## Scaffolded structure

```text
Phil_and_Jim_Dandy_Show/
├── phil_dandy_skg.py
├── Jim_dandy_skg.py
├── archive/
├── backend/
│   └── app/
│       ├── api/
│       ├── core/
│       ├── models/
│       ├── schemas/
│       ├── services/
│       │   ├── audio/
│       │   ├── production/
│       │   ├── storage/
│       │   └── tts/
│       └── websockets/
├── config/
├── docs/
├── episodes/
├── frontend/                  # React/Vite app (current UI)
│   ├── public/
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── lib/
│       ├── styles/
│       └── tabs/              # Episode / Ad / Social / System panels
├── logs/
├── scripts/
├── staging/
└── tests/
```

## Intent
- `backend/`: FastAPI application and services
- `frontend/`: React/Vite studio dashboard
- `episodes/`: persistent episode output and metadata
- `config/`: path, voice, and environment configuration
- `scripts/`: setup, diagnostics, and maintenance helpers
- `staging/`: temporary production assets
- `archive/`: internal project archives
- `tests/`: validation and regression coverage
