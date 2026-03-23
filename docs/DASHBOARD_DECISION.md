# Dashboard Decision

## Current decision
- Preserve the control-rich dashboard approach.
- The active implementation is the React/Vite “Dandy Studio” UI (tabs: Episode, Ads, Social, System), rebuilt from the prior Dandy-master control surface.

## Why this dashboard wins
- It has the richest studio control set.
- It includes guest segment planning.
- It includes voice controls and voice export/config concepts.
- It includes script editing, segment editing, production actions, rollback/feedback/export hooks, and episode library behavior.
- It appears in both:
  - `frontend/dandy-show-dashboard/studio.html`
  - `frontend/dandy-show-dashboard/src/components/`

## Merge rule
- We should preserve this dashboard's workflow and control density as much as possible.
- We should not redesign it heavily unless a change is needed to fit the new merged data model or FastAPI endpoints.
- The merged app should feel like this dashboard got cleaned up and wired correctly, not replaced by a simpler UI.
