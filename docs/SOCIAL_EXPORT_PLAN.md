# Social Export Plan

## Purpose
Turn finished episodes and promos into a private one-man social media machine without relying on paid design tools or public-product complexity.

## Goals
- Export platform-ready images and videos from episode audio.
- Reuse one consistent Phil and Jim visual identity.
- Generate post copy, hashtags, CTA text, and sponsor disclosures automatically.
- Support fast recurring promo workflows for the Dandy studio.

## Planned Structure

```text
social/
├── templates/
└── generated/

backend/app/services/social/
├── thumbnail_generator.py
├── audiogram_generator.py
├── post_copy_generator.py
└── package_builder.py
```

## Planned Outputs
- YouTube thumbnails
- Vertical audiograms for Shorts, Reels, and TikTok
- Square or landscape post assets
- Post copy text files
- Hashtag text files
- Final social package zip per episode

## Merge Rule
- Keep this as a layer on top of the audio-first studio.
- Do not let social export distort the core episode production pipeline.
- Build it as reusable helpers that operate on finished episode metadata and audio.

## Brand Default
- Social export now defaults to the locked `gold city sign` master brand.
- The `blue countryside title` art is the alternate scenic brand.
- The `vintage cream double-headphones` art is the main character/logo asset.
- `TECH TALK AND STUFF` is reserved for a segment override, not the main show identity.
