import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Plus, Volume2, Save } from 'lucide-react'
import { api, adsWordsToSec } from '../lib/api'
import { Field, SectionHead, Spinner, Empty, Badge, Divider, Toast } from '../components/ui'
import { useToast } from '../hooks/useToast'

const CATALOG_ITEMS = [
  { key: 'truemark', label: 'TrueMark Mint', desc: 'Blockchain document verification' },
  { key: 'goat',     label: 'GOAT App',      desc: 'Raw data to permanent NFT docs' },
  { key: 'apex',     label: 'APEX Doc',      desc: '7–13 layer forensic PDF' },
  { key: 'vaultforge', label: 'Vault Forge', desc: 'Secure digital vault' },
  { key: 'orb',      label: 'Desktop Orb',   desc: 'AI-powered desktop assistant' },
]

const TONES = ['conversational', 'energetic', 'authoritative', 'friendly', 'urgent', 'professional']
const DURATIONS = [15, 20, 30]

const DEFAULT_ANNOUNCERS = {
  intro: 'announcer_male',
  ad1:   'announcer_male',
  ad2:   'announcer_female',
  outro: 'announcer_female',
}

export default function AdTab() {
  const { toast, showToast } = useToast()

  const [episodes, setEpisodes] = useState([])
  const [activeEpId, setActiveEpId] = useState(null)
  const [ads, setAds] = useState([])
  const [catalog, setCatalog] = useState([])

  // Catalog checkboxes
  const [selected, setSelected] = useState([])

  // Manual ad form
  const [manual, setManual] = useState({
    sponsor: '', product: '', offer: '', cta: '',
    tone: 'conversational', duration_seconds: 20, target_line: '',
  })

  // Announcer settings
  const [announcers, setAnnouncers] = useState(DEFAULT_ANNOUNCERS)
  const [voices, setVoices] = useState([])
  const [savingSettings, setSavingSettings] = useState(false)

  const [generating, setGenerating] = useState(false)

  // ── Load ──
  useEffect(() => {
    api.listEpisodes()
      .then(d => {
        const list = Array.isArray(d) ? d : (d.episodes || [])
        setEpisodes(list)
        if (list.length) selectEp(list[0].episode_id || list[0].id)
      })
      .catch(() => {})

    api.getAdCatalog()
      .then(d => setCatalog(Array.isArray(d) ? d : (d.products || [])))
      .catch(() => {})

    api.voices()
      .then(d => {
        const all = [
          ...(d.edge || []).map(v => v.voice || v),
          ...(d.kokoro || []).map(v => v.id || v),
        ]
        setVoices(all.filter(Boolean))
      })
      .catch(() => {})
  }, [])

  const selectEp = async (id) => {
    setActiveEpId(id)
    try {
      const adData = await api.getAds(id)
      setAds(Array.isArray(adData) ? adData : (adData.ads || []))
    } catch { setAds([]) }
    try {
      const settings = await api.getAdSettings(id)
      if (settings) setAnnouncers({ ...DEFAULT_ANNOUNCERS, ...settings })
    } catch {}
  }

  const toggleCatalog = (key) => setSelected(s => s.includes(key) ? s.filter(k => k !== key) : [...s, key])

  const targetMins = episodes.find(e => (e.episode_id || e.id) === activeEpId)?.target_duration
  const epMins = targetMins ? targetMins / 60 : 35

  // ── Generate from catalog ──
  const generateCatalogAds = async () => {
    if (!activeEpId || selected.length < 2) {
      showToast('Select ≥ 2 products for catalog ads')
      return
    }
    const adCount = epMins > 40 ? 3 : 2
    setGenerating(true)
    try {
      for (let i = 0; i < Math.min(adCount, selected.length); i++) {
        const key = selected[i]
        const item = CATALOG_ITEMS.find(c => c.key === key) || { label: key, desc: '' }
        await api.generateAds(activeEpId, {
          sponsor: item.label,
          product: item.key,
          offer: item.desc,
          cta: 'Visit our website today',
          tone: 'conversational',
          duration_seconds: 20,
          announcer_key: i === 0 ? announcers.ad1 : announcers.ad2,
          insert_into_script: true,
          label: item.key,
        })
      }
      showToast(`${Math.min(adCount, selected.length)} ads generated & inserted ✓`)
      await selectEp(activeEpId)
    } catch (e) {
      showToast('Ad gen failed: ' + e.message.slice(0, 60))
    } finally { setGenerating(false) }
  }

  // ── Manual ad ──
  const submitManual = async () => {
    if (!activeEpId || !manual.sponsor.trim()) {
      showToast('Sponsor required')
      return
    }
    setGenerating(true)
    try {
      await api.generateAds(activeEpId, {
        ...manual,
        target_line: manual.target_line ? +manual.target_line : undefined,
        announcer_key: announcers.ad1,
        insert_into_script: true,
        label: 'manual',
      })
      showToast('Ad created & inserted ✓')
      setManual({ sponsor:'', product:'', offer:'', cta:'', tone:'conversational', duration_seconds:20, target_line:'' })
      await selectEp(activeEpId)
    } catch (e) {
      showToast('Manual ad failed: ' + e.message.slice(0, 60))
    } finally { setGenerating(false) }
  }

  // ── Save announcer settings ──
  const saveAnnouncers = async () => {
    if (!activeEpId) return
    setSavingSettings(true)
    try {
      await api.saveAdSettings(activeEpId, announcers)
      showToast('Announcer settings saved ✓')
    } catch (e) {
      showToast('Save failed: ' + e.message.slice(0, 60))
    } finally { setSavingSettings(false) }
  }

  const setAnn = (k, v) => setAnnouncers(a => ({ ...a, [k]: v }))

  const voiceOptions = voices.length
    ? voices
    : ['announcer_male', 'announcer_female', 'en-US-BrianNeural', 'en-US-GuyNeural']

  return (
    <div className="tab-body">
      {/* ── LEFT: Episode picker ── */}
      <div className="pane-left">
        <SectionHead label="Episode" />
        <div className="scrollable">
          {episodes.map(ep => {
            const id = ep.episode_id || ep.id
            return (
              <div key={id} className={`ep-row ${activeEpId === id ? 'active' : ''}`} onClick={() => selectEp(id)}>
                <div className="ep-num">EP {String(id).padStart(3,'0')}</div>
                <div className="ep-title">{ep.title || id}</div>
                <div className="ep-meta">
                  <span>{ep.target_duration ? Math.round(ep.target_duration/60)+'m' : '—'}</span>
                  {ep.target_duration > 2400 && <Badge type="gold">3 ADS</Badge>}
                </div>
              </div>
            )
          })}
        </div>

        {/* Announcer voice config */}
        <div style={{ borderTop:'1px solid var(--rim)', padding:'1rem', flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'.65rem' }}>
            <span className="section-label">Announcer Voices</span>
            <button className="btn btn-steel btn-sm" onClick={saveAnnouncers} disabled={savingSettings || !activeEpId}>
              {savingSettings ? <Spinner size={10}/> : <Save size={10}/>} SAVE
            </button>
          </div>
          {(['intro','ad1','ad2','outro']).map(slot => (
            <Field key={slot} label={slot.toUpperCase()} className="mb-2" style={{ marginBottom:'.45rem' }}>
              <select className="ds-select" value={announcers[slot] || ''} onChange={e => setAnn(slot, e.target.value)}>
                {voiceOptions.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </Field>
          ))}
        </div>
      </div>

      {/* ── CENTER: Ad generation ── */}
      <div className="pane-main" style={{ overflow:'hidden' }}>
        {/* Catalog section */}
        <div style={{ padding:'1rem', borderBottom:'1px solid var(--rim)', flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'.75rem' }}>
            <div>
              <div className="font-display" style={{ fontSize:'1.1rem', letterSpacing:'.06em', color:'var(--bone)' }}>Catalog Ads</div>
              <div className="font-mono" style={{ fontSize:'.52rem', color:'var(--steel)', marginTop:'.15rem' }}>
                Select ≥2 products · {epMins > 40 ? '3 ads auto-injected (>40m episode)' : '2 ads auto-injected'}
              </div>
            </div>
            <button className="btn btn-solid" onClick={generateCatalogAds} disabled={generating || !activeEpId || selected.length < 2}>
              {generating ? <Spinner size={11}/> : <Plus size={11}/>}
              GENERATE & INSERT ({epMins > 40 ? 3 : 2} ADS)
            </button>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(170px,1fr))', gap:'.45rem' }}>
            {CATALOG_ITEMS.map(item => (
              <label key={item.key} style={{
                display:'flex', alignItems:'flex-start', gap:'.5rem',
                padding:'.6rem .75rem', cursor:'pointer',
                border:`1px solid ${selected.includes(item.key) ? 'var(--gold)' : 'var(--rim)'}`,
                background: selected.includes(item.key) ? 'var(--glow)' : 'var(--surface)',
                transition:'all .15s',
              }}>
                <input type="checkbox" checked={selected.includes(item.key)} onChange={() => toggleCatalog(item.key)} style={{ marginTop:2 }} />
                <div>
                  <div style={{ fontSize:'.78rem', fontWeight:700, color: selected.includes(item.key) ? 'var(--gold)' : 'var(--bone)' }}>{item.label}</div>
                  <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)', marginTop:'.1rem' }}>{item.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Manual ad form */}
        <div className="scrollable">
          <div style={{ padding:'1rem', borderBottom:'1px solid var(--rim)' }}>
            <div className="font-display" style={{ fontSize:'1.1rem', letterSpacing:'.06em', color:'var(--bone)', marginBottom:'.75rem' }}>Manual Ad</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'.6rem', marginBottom:'.6rem' }}>
              <Field label="Sponsor">
                <input className="ds-input" value={manual.sponsor} onChange={e => setManual(m => ({...m, sponsor:e.target.value}))} placeholder="e.g. True Mark Mint" />
              </Field>
              <Field label="Product">
                <input className="ds-input" value={manual.product} onChange={e => setManual(m => ({...m, product:e.target.value}))} placeholder="Product name or SKU" />
              </Field>
              <Field label="Offer / Tagline">
                <input className="ds-input" value={manual.offer} onChange={e => setManual(m => ({...m, offer:e.target.value}))} placeholder="e.g. First mint free" />
              </Field>
              <Field label="CTA">
                <input className="ds-input" value={manual.cta} onChange={e => setManual(m => ({...m, cta:e.target.value}))} placeholder="e.g. Visit truemarkmint.com" />
              </Field>
              <Field label="Tone">
                <select className="ds-select" value={manual.tone} onChange={e => setManual(m => ({...m, tone:e.target.value}))}>
                  {TONES.map(t => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Duration">
                <select className="ds-select" value={manual.duration_seconds} onChange={e => setManual(m => ({...m, duration_seconds:+e.target.value}))}>
                  {DURATIONS.map(d => <option key={d} value={d}>{d}s</option>)}
                </select>
              </Field>
            </div>
            <Field label="Insert after line # (optional)">
              <input className="ds-input" type="number" value={manual.target_line} onChange={e => setManual(m => ({...m, target_line:e.target.value}))} placeholder="Leave blank for auto-placement" style={{ width:180 }} />
            </Field>
            <div style={{ marginTop:'.75rem', display:'flex', alignItems:'center', gap:'.5rem' }}>
              <button className="btn btn-gold" onClick={submitManual} disabled={generating || !activeEpId}>
                {generating ? <Spinner size={11}/> : <Plus size={11}/>} CREATE & INSERT AD
              </button>
              <span className="font-mono" style={{ fontSize:'.52rem', color:'var(--steel)' }}>Backend normalizes to ~18s (10–22s bounds)</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT: Ad list ── */}
      <div className="pane-right">
        <SectionHead label={`Ads (${ads.length})`}>
          <button className="icon-btn" onClick={() => activeEpId && selectEp(activeEpId)}><RefreshCw size={10}/></button>
        </SectionHead>
        <div className="scrollable" style={{ padding:'.75rem' }}>
          {ads.length === 0 && <Empty msg="No ads yet" />}
          {ads.map((ad, i) => {
            const text = ad.text || ad.copy || ad.content || ''
            const dur = adsWordsToSec(text)
            const isOk = dur >= 10 && dur <= 22
            return (
              <div key={i} className="ad-card">
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'.35rem' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'.4rem' }}>
                    <Badge type="ad">AD {i+1}</Badge>
                    <span className="font-mono" style={{ fontSize:'.5rem', color:'var(--gold)', fontWeight:500 }}>
                      {ad.sponsor || ad.label || '—'}
                    </span>
                  </div>
                  <Badge type={isOk ? 'green' : 'gold'}>~{dur}s</Badge>
                </div>
                {ad.announcer_key && (
                  <div style={{ display:'flex', alignItems:'center', gap:'.3rem', marginBottom:'.3rem' }}>
                    <Volume2 size={9} style={{ color:'var(--steel)' }}/>
                    <span className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)' }}>{ad.announcer_key}</span>
                  </div>
                )}
                <div style={{ fontSize:'.75rem', color:'var(--dim)', lineHeight:1.5, marginTop:'.3rem' }}>
                  {text.slice(0, 180)}{text.length > 180 ? '…' : ''}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <Toast {...toast} />
    </div>
  )
}
