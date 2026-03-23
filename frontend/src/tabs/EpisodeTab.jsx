import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  Plus, RefreshCw, Zap, Play, Download, FileText,
  Clock, History, MessageSquare, Upload, Mic, ChevronDown,
  ChevronRight, Trash2, ArrowUp, ArrowDown, Edit2, Check, X, Wifi
} from 'lucide-react'
import { api, wordsToSeconds, secondsToDisplay } from '../lib/api'
import { Modal, Field, StatBox, SectionHead, Spinner, Empty, Badge, Divider, Toast } from '../components/ui'
import { useToast } from '../hooks/useToast'

const SPEAKERS = ['PHIL', 'JIM', 'HOST', 'GUEST']
const SPK_CLASS = { PHIL: 'spk-phil', JIM: 'spk-jim', HOST: 'spk-host', GUEST: 'spk-guest' }

export default function EpisodeTab() {
  const { toast, showToast } = useToast()
  const [episodes, setEpisodes] = useState([])
  const [activeEp, setActiveEp] = useState(null)
  const [script, setScript] = useState(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [producing, setProducing] = useState(false)

  // Modals
  const [showCreate, setShowCreate] = useState(false)
  const [showVersions, setShowVersions] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)
  const [showAssets, setShowAssets] = useState(false)
  const [showCue, setShowCue] = useState(false)

  // Line editing
  const [selectedLine, setSelectedLine] = useState(null)
  const [editingLine, setEditingLine] = useState(null)

  // Versions
  const [versions, setVersions] = useState([])

  // Assets
  const [assets, setAssets] = useState([])

  // Feedback
  const [feedbackText, setFeedbackText] = useState('')

  // WS
  const wsRef = useRef(null)
  const [wsLog, setWsLog] = useState([])
  const [wsConnected, setWsConnected] = useState(false)

  // ── Load episodes ──
  const loadEpisodes = useCallback(async () => {
    try {
      const data = await api.listEpisodes()
      const list = Array.isArray(data) ? data : (data.episodes || [])
      setEpisodes(list)
      if (list.length && !activeEp) selectEpisode(list[0])
    } catch (e) {
      showToast('Could not load episodes')
    }
  }, [activeEp])

  useEffect(() => { loadEpisodes() }, [])

  const selectEpisode = async (ep) => {
    setActiveEp(ep)
    setSelectedLine(null)
    setEditingLine(null)
    try {
      const s = await api.getScript(ep.episode_id || ep.id)
      setScript(s)
    } catch { setScript(null) }
    try {
      const a = await api.listAssets(ep.episode_id || ep.id)
      setAssets(Array.isArray(a) ? a : (a.assets || []))
    } catch { setAssets([]) }
  }

  const epId = activeEp?.episode_id || activeEp?.id

  // ── Stats ──
  const lines = script?.lines || script?.script || []
  const philLines = lines.filter(l => l.speaker === 'PHIL').length
  const jimLines  = lines.filter(l => l.speaker === 'JIM').length
  const hostLines = lines.filter(l => l.speaker === 'HOST').length
  const adLines   = lines.filter(l => l.type === 'ad' || l.speaker === 'HOST').length
  const allText   = lines.map(l => l.text || l.line || '').join(' ')
  const runtimeSec = wordsToSeconds(allText)
  const runtimeMin = runtimeSec / 60
  const targetOk  = runtimeMin >= 28 && runtimeMin <= 47
  const mediaCues = lines.filter(l => l.cue || l.media_cue).length

  // ── Generate ──
  const handleGenerate = async () => {
    if (!activeEp) return
    const jobId = activeEp.job_id || epId
    setGenerating(true)
    try {
      const res = await api.generateScript(jobId)
      showToast('Script generated ✓')
      await selectEpisode(activeEp)
    } catch (e) {
      showToast('Generate failed: ' + e.message.slice(0, 80))
    } finally { setGenerating(false) }
  }

  // ── Produce ──
  const handleProduce = async () => {
    if (!activeEp) return
    const jobId = activeEp.job_id || epId
    setProducing(true)
    try {
      await api.produce(jobId)
      showToast('Production queued ✓')
    } catch (e) {
      showToast('Produce failed: ' + e.message.slice(0, 80))
    } finally { setProducing(false) }
  }

  // ── Export ──
  const handleExport = async (format) => {
    if (!epId) return
    try {
      const data = await api.exportEpisode(epId, format)
      const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'text/plain' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = `episode_${epId}.${format}`; a.click()
      showToast(`Exported as .${format}`)
    } catch (e) { showToast('Export failed: ' + e.message.slice(0, 60)) }
  }

  // ── Edit line ──
  const saveLineEdit = async () => {
    if (!editingLine || !epId) return
    try {
      await api.editScript({
        episode_id: epId,
        action: 'modify_line',
        line_index: editingLine.index,
        speaker: editingLine.speaker,
        text: editingLine.text,
      })
      showToast('Line updated')
      setEditingLine(null)
      await selectEpisode(activeEp)
    } catch (e) { showToast('Edit failed: ' + e.message.slice(0, 60)) }
  }

  const addLineAfter = async (index) => {
    if (!epId) return
    try {
      await api.editScript({ episode_id: epId, action: 'add_line', after_index: index, speaker: 'PHIL', text: '' })
      await selectEpisode(activeEp)
      showToast('Line added')
    } catch (e) { showToast('Add line failed') }
  }

  const deleteLine = async (index) => {
    if (!epId || !window.confirm('Delete this line?')) return
    try {
      await api.editScript({ episode_id: epId, action: 'delete_line', line_index: index })
      await selectEpisode(activeEp)
      showToast('Line deleted')
    } catch (e) { showToast('Delete failed') }
  }

  const moveLine = async (index, dir) => {
    if (!epId) return
    try {
      await api.editScript({ episode_id: epId, action: 'move_line', line_index: index, direction: dir > 0 ? 'down' : 'up' })
      await selectEpisode(activeEp)
    } catch (e) { showToast('Move failed') }
  }

  // ── Versions ──
  const loadVersions = async () => {
    if (!epId) return
    try {
      const v = await api.getVersions(epId)
      setVersions(Array.isArray(v) ? v : (v.versions || []))
    } catch { setVersions([]) }
    setShowVersions(true)
  }

  const doRollback = async (version) => {
    if (!epId || !window.confirm(`Rollback to version ${version}?`)) return
    try {
      await api.rollback(epId, version)
      showToast('Rolled back ✓')
      setShowVersions(false)
      await selectEpisode(activeEp)
    } catch (e) { showToast('Rollback failed') }
  }

  // ── Feedback ──
  const submitFeedback = async () => {
    if (!epId || !feedbackText.trim()) return
    try {
      await api.submitFeedback(epId, feedbackText)
      showToast('Feedback submitted ✓')
      setFeedbackText('')
      setShowFeedback(false)
    } catch (e) { showToast('Feedback failed') }
  }

  // ── Assets ──
  const fileRef = useRef(null)
  const [assetLabel, setAssetLabel] = useState('')
  const [assetDesc, setAssetDesc] = useState('')
  const [assetRole, setAssetRole] = useState('sfx')

  const uploadAsset = async (file) => {
    if (!epId || !file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('label', assetLabel || file.name)
    fd.append('description', assetDesc)
    fd.append('role', assetRole)
    try {
      await api.uploadAsset(epId, fd)
      showToast('Asset uploaded ✓')
      const a = await api.listAssets(epId)
      setAssets(Array.isArray(a) ? a : (a.assets || []))
    } catch (e) { showToast('Upload failed') }
  }

  // ── WS ──
  const connectWs = () => {
    if (!epId) return
    if (wsRef.current) wsRef.current.close()
    const ws = new WebSocket(`ws://${location.host}/ws/${epId}`)
    ws.onopen = () => { setWsConnected(true); setWsLog(l => [...l, '✓ connected']) }
    ws.onmessage = e => setWsLog(l => [...l, e.data].slice(-50))
    ws.onclose = () => { setWsConnected(false); setWsLog(l => [...l, '✗ disconnected']) }
    wsRef.current = ws
  }

  // ── Media cue ──
  const [cueForm, setCueForm] = useState({ line_index: 0, cue_type: 'sfx', asset_id: '', note: '' })
  const addCue = async () => {
    if (!epId) return
    try {
      await api.addMediaCue(epId, cueForm)
      showToast('Cue added ✓')
      setShowCue(false)
      await selectEpisode(activeEp)
    } catch (e) { showToast('Cue failed') }
  }

  return (
    <div className="tab-body">
      {/* ── LEFT: Episode list ── */}
      <div className="pane-left">
        <SectionHead label="Episodes">
          <button className="btn btn-gold btn-sm" onClick={() => setShowCreate(true)}>
            <Plus size={10} /> NEW
          </button>
          <button className="icon-btn" onClick={loadEpisodes}><RefreshCw size={10} /></button>
        </SectionHead>
        <div className="scrollable">
          {episodes.length === 0 && <Empty msg="No episodes found" />}
          {episodes.map(ep => {
            const id = ep.episode_id || ep.id
            const isActive = epId === id
            return (
              <div key={id} className={`ep-row ${isActive ? 'active' : ''}`} onClick={() => selectEpisode(ep)}>
                <div className="ep-num">EP {String(id).padStart(3,'0')}</div>
                <div className="ep-title">{ep.title || ep.name || id}</div>
                <div className="ep-meta">
                  <span>{ep.target_duration ? Math.round(ep.target_duration/60) + 'm' : '—'}</span>
                  <Badge type={ep.status === 'completed' ? 'green' : 'steel'}>{ep.status || 'draft'}</Badge>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── CENTER: Script editor ── */}
      <div className="pane-main">
        {/* Header */}
        <div className="section-head" style={{ flexWrap: 'wrap', gap: '.45rem', height: 'auto', padding: '.7rem 1rem' }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div className="font-display" style={{ fontSize: '1.35rem', letterSpacing: '.06em', color: 'var(--bone)', lineHeight: 1 }}>
              {activeEp?.title || 'Select an episode'}
            </div>
            {activeEp && (
              <div className="gap-row" style={{ marginTop: '.3rem' }}>
                <Badge type={targetOk ? 'green' : 'gold'}>
                  {secondsToDisplay(runtimeSec)} / 30–45m
                </Badge>
                <span className="font-mono" style={{ fontSize: '.5rem', color: 'var(--steel)' }}>{lines.length} lines</span>
              </div>
            )}
          </div>
          <div className="gap-row" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-gold btn-sm" onClick={handleGenerate} disabled={!activeEp || generating}>
              {generating ? <Spinner size={11} /> : <Zap size={11} />}
              {generating ? 'GENERATING...' : 'GENERATE'}
            </button>
            <button className="btn btn-solid btn-sm" onClick={handleProduce} disabled={!activeEp || producing}>
              {producing ? <Spinner size={11} /> : <Play size={11} />}
              {producing ? 'QUEUING...' : 'PRODUCE'}
            </button>
            <div style={{ position: 'relative' }}>
              <ExportMenu onExport={handleExport} disabled={!activeEp} />
            </div>
            <button className="btn btn-steel btn-sm" onClick={loadVersions} disabled={!activeEp}>
              <History size={10} /> VERSIONS
            </button>
            <button className="btn btn-steel btn-sm" onClick={() => setShowFeedback(true)} disabled={!activeEp}>
              <MessageSquare size={10} /> FEEDBACK
            </button>
            <button className="btn btn-steel btn-sm" onClick={() => setShowAssets(true)} disabled={!activeEp}>
              <Upload size={10} /> ASSETS
            </button>
            <button className={`btn btn-sm ${wsConnected ? 'btn-green' : 'btn-steel'}`} onClick={connectWs} disabled={!activeEp}>
              <Wifi size={10} /> {wsConnected ? 'WS ON' : 'WS'}
            </button>
          </div>
        </div>

        {/* Stats row */}
        {activeEp && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '.4rem', padding: '.6rem 1rem', borderBottom: '1px solid var(--rim)', flexShrink: 0 }}>
            <StatBox val={lines.length} label="Lines" />
            <StatBox val={philLines} label="Phil" />
            <StatBox val={jimLines}  label="Jim" />
            <StatBox val={hostLines} label="Host" />
            <StatBox val={adLines}   label="Ads" />
            <StatBox val={assets.length} label="Assets" />
            <StatBox val={secondsToDisplay(runtimeSec)} label="Runtime" tone={targetOk ? 'ok' : 'warn'} />
          </div>
        )}

        {/* Script lines */}
        <div className="scrollable" style={{ padding: '.75rem 1rem' }}>
          {!activeEp && <Empty msg="← Select an episode to begin" />}
          {activeEp && lines.length === 0 && (
            <div style={{ textAlign: 'center', paddingTop: '3rem' }}>
              <Empty msg="No script yet — click GENERATE to create one" />
              <button className="btn btn-gold" style={{ marginTop: '1rem' }} onClick={handleGenerate} disabled={generating}>
                <Zap size={11} /> {generating ? 'Generating...' : 'Generate Script'}
              </button>
            </div>
          )}
          {lines.map((line, idx) => {
            const isEditing = editingLine?.index === idx
            const isSelected = selectedLine === idx
            const text = line.text || line.line || ''
            const speaker = line.speaker || 'PHIL'

            return (
              <div key={idx} className={`script-line ${isSelected ? 'selected' : ''}`} onClick={() => setSelectedLine(isSelected ? null : idx)}>
                <div className="script-line-head">
                  <span className="line-num">#{idx + 1}</span>
                  {isEditing ? (
                    <select
                      className="ds-select"
                      style={{ width: 72, fontSize: '.6rem', padding: '.2rem .4rem' }}
                      value={editingLine.speaker}
                      onChange={e => setEditingLine(l => ({ ...l, speaker: e.target.value }))}
                    >
                      {SPEAKERS.map(s => <option key={s}>{s}</option>)}
                    </select>
                  ) : (
                    <span className={`line-speaker ${SPK_CLASS[speaker] || 'spk-host'}`}>{speaker}</span>
                  )}
                  {isEditing ? (
                    <textarea
                      className="ds-textarea"
                      style={{ minHeight: 52, flex: 1 }}
                      value={editingLine.text}
                      onChange={e => setEditingLine(l => ({ ...l, text: e.target.value }))}
                      autoFocus
                    />
                  ) : (
                    <span className={`line-text ${isSelected ? 'expanded' : ''}`}>{text}</span>
                  )}
                  {isEditing ? (
                    <div className="gap-row">
                      <button className="icon-btn" onClick={saveLineEdit}><Check size={10} /></button>
                      <button className="icon-btn" onClick={() => setEditingLine(null)}><X size={10} /></button>
                    </div>
                  ) : (
                    isSelected && (
                      <div className="gap-row" onClick={e => e.stopPropagation()}>
                        <button className="icon-btn" title="Edit" onClick={() => setEditingLine({ index: idx, speaker, text })}><Edit2 size={9} /></button>
                        <button className="icon-btn" title="Move up" onClick={() => moveLine(idx, -1)}><ArrowUp size={9} /></button>
                        <button className="icon-btn" title="Move down" onClick={() => moveLine(idx, 1)}><ArrowDown size={9} /></button>
                        <button className="icon-btn" title="Add after" onClick={() => addLineAfter(idx)}><Plus size={9} /></button>
                        <button className="icon-btn del" title="Delete" onClick={() => deleteLine(idx)}><Trash2 size={9} /></button>
                        <button className="icon-btn" title="Add media cue" onClick={() => { setCueForm(c => ({...c, line_index: idx})); setShowCue(true) }}><Mic size={9} /></button>
                      </div>
                    )
                  )}
                </div>
              </div>
            )
          })}

          {/* WS log */}
          {wsLog.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <div className="section-label" style={{ marginBottom: '.4rem' }}>WebSocket Log</div>
              <div className="code-block">{wsLog.join('\n')}</div>
            </div>
          )}
        </div>
      </div>

      {/* ── RIGHT: Actions panel ── */}
      <div className="pane-right">
        <SectionHead label="Audio" />
        <div style={{ padding: '.9rem 1rem', borderBottom: '1px solid var(--rim)' }}>
          {activeEp && (
            <>
              <audio controls style={{ width: '100%', marginBottom: '.6rem' }} src={api.audioUrl(epId)} />
              <button className="btn btn-gold" style={{ width: '100%' }} onClick={() => window.open(api.audioUrl(epId))}>
                <Download size={10} /> DOWNLOAD FINAL.MP3
              </button>
            </>
          )}
          {!activeEp && <Empty msg="Select episode" />}
        </div>

        <SectionHead label="Quick Add Line" />
        <QuickAddLine epId={epId} onDone={() => selectEpisode(activeEp)} showToast={showToast} disabled={!activeEp} />
      </div>

      {/* ── Modals ── */}
      {showCreate && (
        <CreateEpisodeModal
          onClose={() => setShowCreate(false)}
          onCreated={(ep) => { setShowCreate(false); loadEpisodes(); showToast('Episode created ✓') }}
          showToast={showToast}
        />
      )}

      {showVersions && (
        <Modal title="Script Versions" onClose={() => setShowVersions(false)}>
          {versions.length === 0 && <Empty msg="No versions found" />}
          {versions.map((v, i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'.6rem 0', borderBottom:'1px solid var(--rim)' }}>
              <div>
                <div className="font-mono" style={{ fontSize:'.62rem', color:'var(--bone)' }}>v{v.version || v.version_id || i+1}</div>
                <div className="font-mono" style={{ fontSize:'.52rem', color:'var(--steel)' }}>{v.created_at || v.timestamp || '—'} · {v.lines || '?'} lines</div>
              </div>
              <button className="btn btn-gold btn-sm" onClick={() => doRollback(v.version || v.version_id || i+1)}>ROLLBACK</button>
            </div>
          ))}
        </Modal>
      )}

      {showFeedback && (
        <Modal title="Customer Feedback" onClose={() => setShowFeedback(false)}
          footer={<>
            <button className="btn btn-steel" onClick={() => setShowFeedback(false)}>CANCEL</button>
            <button className="btn btn-solid" onClick={submitFeedback}>SUBMIT</button>
          </>}
        >
          <Field label="Feedback">
            <textarea className="ds-textarea" style={{ minHeight: 120 }} value={feedbackText} onChange={e => setFeedbackText(e.target.value)} placeholder="Enter feedback for this episode..." />
          </Field>
        </Modal>
      )}

      {showAssets && (
        <Modal title="Episode Assets" onClose={() => setShowAssets(false)} wide>
          <div style={{ marginBottom: '1rem' }}>
            <div className="section-label" style={{ marginBottom: '.6rem' }}>Upload New Asset</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'.6rem', marginBottom:'.6rem' }}>
              <Field label="Label">
                <input className="ds-input" value={assetLabel} onChange={e => setAssetLabel(e.target.value)} placeholder="Asset label" />
              </Field>
              <Field label="Role">
                <select className="ds-select" value={assetRole} onChange={e => setAssetRole(e.target.value)}>
                  {['sfx','music','voice','image','document'].map(r => <option key={r}>{r}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Description">
              <input className="ds-input" value={assetDesc} onChange={e => setAssetDesc(e.target.value)} placeholder="Optional description" />
            </Field>
            <input type="file" ref={fileRef} style={{ display:'none' }} onChange={e => uploadAsset(e.target.files[0])} />
            <button className="btn btn-gold" style={{ marginTop:'.7rem' }} onClick={() => fileRef.current?.click()}>
              <Upload size={11} /> CHOOSE FILE & UPLOAD
            </button>
          </div>
          <Divider />
          <div className="section-label" style={{ marginBottom:'.6rem' }}>Attached Assets ({assets.length})</div>
          {assets.length === 0 && <Empty msg="No assets attached" />}
          {assets.map((a, i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'.55rem .7rem', border:'1px solid var(--rim)', marginBottom:'.35rem', background:'var(--surface)' }}>
              <div>
                <div style={{ fontSize:'.82rem', fontWeight:700 }}>{a.label || a.filename || a.name}</div>
                <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)' }}>{a.role} · {a.description || '—'}</div>
              </div>
              <a href={api.assetUrl(epId, a.asset_id || a.id)} target="_blank" rel="noreferrer">
                <button className="btn btn-steel btn-sm"><Download size={9}/> OPEN</button>
              </a>
            </div>
          ))}
        </Modal>
      )}

      {showCue && (
        <Modal title="Add Media Cue" onClose={() => setShowCue(false)}
          footer={<>
            <button className="btn btn-steel" onClick={() => setShowCue(false)}>CANCEL</button>
            <button className="btn btn-solid" onClick={addCue}>ADD CUE</button>
          </>}
        >
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'.6rem' }}>
            <Field label="Line Index">
              <input className="ds-input" type="number" value={cueForm.line_index} onChange={e => setCueForm(c => ({...c, line_index: +e.target.value}))} />
            </Field>
            <Field label="Cue Type">
              <select className="ds-select" value={cueForm.cue_type} onChange={e => setCueForm(c => ({...c, cue_type: e.target.value}))}>
                {['sfx','music','voice','transition'].map(t => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Asset ID">
              <select className="ds-select" value={cueForm.asset_id} onChange={e => setCueForm(c => ({...c, asset_id: e.target.value}))}>
                <option value="">— none —</option>
                {assets.map(a => <option key={a.asset_id || a.id} value={a.asset_id || a.id}>{a.label || a.filename}</option>)}
              </select>
            </Field>
            <Field label="Note">
              <input className="ds-input" value={cueForm.note} onChange={e => setCueForm(c => ({...c, note: e.target.value}))} placeholder="Optional note" />
            </Field>
          </div>
        </Modal>
      )}

      <Toast {...toast} />
    </div>
  )
}

// ── Create Episode Modal ──────────────────────────────────────────────────────
function CreateEpisodeModal({ onClose, onCreated, showToast }) {
  const [form, setForm] = useState({
    episode_id: '',
    title: '',
    topic: '',
    description: '',
    key_points: '',
    custom_instructions: '',
    target_minutes: 40,
  })
  const [busy, setBusy] = useState(false)

  const targetWords = Math.round(form.target_minutes * 160)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async () => {
    if (!form.title.trim()) { showToast('Title required'); return }
    setBusy(true)
    try {
      const body = {
        ...form,
        target_duration: form.target_minutes * 60,
        key_points: form.key_points.split('\n').map(s => s.trim()).filter(Boolean),
        target_word_count: targetWords,
      }
      const res = await api.createEpisode(body)
      onCreated(res)
    } catch (e) {
      showToast('Create failed: ' + e.message.slice(0, 80))
    } finally { setBusy(false) }
  }

  return (
    <Modal title="Create Episode" onClose={onClose}
      footer={<>
        <button className="btn btn-steel" onClick={onClose}>CANCEL</button>
        <button className="btn btn-solid" onClick={submit} disabled={busy}>
          {busy ? <Spinner size={11}/> : <Plus size={11}/>} CREATE
        </button>
      </>}
    >
      <div style={{ display:'flex', flexDirection:'column', gap:'.65rem' }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'.6rem' }}>
          <Field label="Episode ID">
            <input className="ds-input" value={form.episode_id} onChange={e => set('episode_id', e.target.value)} placeholder="e.g. ep_042" />
          </Field>
          <Field label="Title">
            <input className="ds-input" value={form.title} onChange={e => set('title', e.target.value)} placeholder="Episode title" />
          </Field>
        </div>
        <Field label="Main Topic">
          <input className="ds-input" value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="What's this episode about?" />
        </Field>
        <Field label="Description">
          <textarea className="ds-textarea" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Longer description / context..." />
        </Field>
        <Field label="Key Points (one per line)">
          <textarea className="ds-textarea" value={form.key_points} onChange={e => set('key_points', e.target.value)} placeholder={"Point 1\nPoint 2\nPoint 3"} />
        </Field>
        <Field label="Custom Instructions">
          <textarea className="ds-textarea" style={{ minHeight:56 }} value={form.custom_instructions} onChange={e => set('custom_instructions', e.target.value)} placeholder="Any special tone/format instructions..." />
        </Field>
        <Field label={`Target Length: ${form.target_minutes} min (~${targetWords.toLocaleString()} words)`}>
          <div style={{ display:'flex', alignItems:'center', gap:'.8rem' }}>
            <span className="font-mono" style={{ fontSize:'.52rem', color:'var(--steel)', flexShrink:0 }}>30m</span>
            <input type="range" min={30} max={45} step={1} value={form.target_minutes} onChange={e => set('target_minutes', +e.target.value)} />
            <span className="font-mono" style={{ fontSize:'.52rem', color:'var(--steel)', flexShrink:0 }}>45m</span>
          </div>
        </Field>
      </div>
    </Modal>
  )
}

// ── Export menu ───────────────────────────────────────────────────────────────
function ExportMenu({ onExport, disabled }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ position:'relative' }}>
      <button className="btn btn-steel btn-sm" onClick={() => setOpen(o => !o)} disabled={disabled}>
        <Download size={10} /> EXPORT <ChevronDown size={9} />
      </button>
      {open && (
        <div style={{ position:'absolute', top:'100%', right:0, background:'var(--panel)', border:'1px solid var(--rim)', zIndex:50, minWidth:120, marginTop:2 }}>
          {['json','txt','srt'].map(f => (
            <div key={f} style={{ padding:'.5rem .8rem', cursor:'pointer', fontFamily:'DM Mono,monospace', fontSize:'.58rem', letterSpacing:'.1em', color:'var(--bone)' }}
              onMouseEnter={e => e.currentTarget.style.background='var(--glow)'}
              onMouseLeave={e => e.currentTarget.style.background=''}
              onClick={() => { onExport(f); setOpen(false) }}>
              .{f.toUpperCase()}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Quick Add Line (right panel) ─────────────────────────────────────────────
function QuickAddLine({ epId, onDone, showToast, disabled }) {
  const [speaker, setSpeaker] = useState('PHIL')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!epId || !text.trim()) return
    setBusy(true)
    try {
      await api.editScript({ episode_id: epId, action: 'add_line', speaker, text })
      setText('')
      onDone()
      showToast('Line added')
    } catch (e) { showToast('Failed') }
    finally { setBusy(false) }
  }

  return (
    <div style={{ padding:'.9rem 1rem', display:'flex', flexDirection:'column', gap:'.55rem' }}>
      <Field label="Speaker">
        <select className="ds-select" value={speaker} onChange={e => setSpeaker(e.target.value)} disabled={disabled}>
          {SPEAKERS.map(s => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <Field label="Line">
        <textarea className="ds-textarea" style={{ minHeight:64 }} value={text} onChange={e => setText(e.target.value)} placeholder="Dialogue text..." disabled={disabled} />
      </Field>
      <button className="btn btn-gold" onClick={submit} disabled={disabled || busy || !text.trim()}>
        {busy ? <Spinner size={11}/> : <Plus size={11}/>} ADD LINE
      </button>
    </div>
  )
}
