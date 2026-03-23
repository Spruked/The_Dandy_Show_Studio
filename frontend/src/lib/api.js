const BASE = ''  // Vite proxy handles /api, /audio, /ws

async function req(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
  })
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = text }
  if (!res.ok) throw new Error(data?.detail || data || `HTTP ${res.status}`)
  return data
}

// Episodes
export const api = {
  // ── Episodes ──
  listEpisodes: ()                         => req('/api/episodes'),
  createEpisode: (body)                    => req('/api/episodes/create', { method: 'POST', body: JSON.stringify(body) }),
  generateScript: (jobId)                  => req(`/api/episodes/generate-script?job_id=${encodeURIComponent(jobId)}`, { method: 'POST' }),
  produce: (jobId, body={})               => req(`/api/episodes/produce?job_id=${encodeURIComponent(jobId)}`, { method: 'POST', body: JSON.stringify(body) }),
  editScript: (body)                       => req('/api/episodes/edit-script', { method: 'POST', body: JSON.stringify(body) }),
  getScript: (id)                          => req(`/api/episodes/${encodeURIComponent(id)}/script`),
  exportEpisode: (id, format='json')       => req(`/api/episodes/${encodeURIComponent(id)}/export?format=${format}`),
  getVersions: (id)                        => req(`/api/episodes/${encodeURIComponent(id)}/script-versions`),
  rollback: (id, version)                  => req(`/api/episodes/${encodeURIComponent(id)}/rollback?version=${encodeURIComponent(version)}`, { method: 'POST' }),
  submitFeedback: (id, feedback)           => req(`/api/episodes/${encodeURIComponent(id)}/customer-feedback`, { method: 'POST', body: JSON.stringify({ feedback }) }),

  // ── Assets ──
  listAssets: (id)                         => req(`/api/episodes/${encodeURIComponent(id)}/assets`),
  uploadAsset: (id, formData)              => fetch(`/api/episodes/${encodeURIComponent(id)}/assets`, { method: 'POST', body: formData }).then(r => r.json()),
  assetUrl: (id, assetId)                  => `/api/episodes/${encodeURIComponent(id)}/assets/${assetId}/file`,
  addMediaCue: (id, body)                  => req(`/api/episodes/${encodeURIComponent(id)}/media-cues`, { method: 'POST', body: JSON.stringify(body) }),

  // ── Ads ──
  getAdCatalog: ()                         => req('/api/ads/catalog'),
  generateAds: (id, body)                  => req(`/api/episodes/${encodeURIComponent(id)}/ads`, { method: 'POST', body: JSON.stringify(body) }),
  getAds: (id)                             => req(`/api/episodes/${encodeURIComponent(id)}/ads`),
  getAdSettings: (id)                      => req(`/api/episodes/${encodeURIComponent(id)}/ad-settings`),
  saveAdSettings: (id, body)               => req(`/api/episodes/${encodeURIComponent(id)}/ad-settings`, { method: 'POST', body: JSON.stringify(body) }),

  // ── Social ──
  socialPackage: (id)                      => req(`/api/episodes/${encodeURIComponent(id)}/social-package`, { method: 'POST' }),
  audioUrl: (id)                           => `/audio/${encodeURIComponent(id)}/final.mp3`,

  // ── System ──
  health: ()                               => req('/api/system/health'),
  configSummary: ()                        => req('/api/system/config-summary'),
  voices: ()                               => req('/api/voices'),
}

// Words to seconds at 160 wpm (approx 2.67 wps)
export function wordsToSeconds(text) {
  if (!text) return 0
  return Math.round((text.trim().split(/\s+/).length / 160) * 60)
}

export function secondsToDisplay(s) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2,'0')}`
}

export function adsWordsToSec(text) {
  if (!text) return 0
  return Math.round(text.trim().split(/\s+/).length / 2.7)
}
