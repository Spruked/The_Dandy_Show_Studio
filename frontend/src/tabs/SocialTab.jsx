import React, { useState, useEffect } from 'react'
import { Share2, Download, RefreshCw, CheckCircle, XCircle, Clock } from 'lucide-react'
import { api } from '../lib/api'
import { SectionHead, StatBox, Empty, Badge, Spinner, Toast } from '../components/ui'
import { useToast } from '../hooks/useToast'

export default function SocialTab() {
  const { toast, showToast } = useToast()
  const [episodes, setEpisodes] = useState([])
  const [activeEp, setActiveEp] = useState(null)
  const [summary, setSummary] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [socialResult, setSocialResult] = useState(null)

  useEffect(() => {
    api.listEpisodes()
      .then(d => {
        const list = Array.isArray(d) ? d : (d.episodes || [])
        setEpisodes(list)
        if (list.length) selectEp(list[0])
      })
      .catch(() => {})
  }, [])

  const selectEp = async (ep) => {
    setActiveEp(ep)
    setSocialResult(null)
    try {
      const s = await api.getScript(ep.episode_id || ep.id)
      const ads = await api.getAds(ep.episode_id || ep.id).catch(() => [])
      const assets = await api.listAssets(ep.episode_id || ep.id).catch(() => [])
      setSummary({ script: s, ads: Array.isArray(ads) ? ads : (ads.ads||[]), assets: Array.isArray(assets) ? assets : (assets.assets||[]) })
    } catch { setSummary(null) }
  }

  const epId = activeEp?.episode_id || activeEp?.id

  const generateSocial = async () => {
    if (!epId) return
    setGenerating(true)
    try {
      const res = await api.socialPackage(epId)
      setSocialResult(res)
      showToast('Social package generated ✓')
    } catch (e) {
      showToast('Social package failed: ' + e.message.slice(0, 60))
    } finally { setGenerating(false) }
  }

  const lines = summary?.script?.lines || summary?.script?.script || []
  const philCount = lines.filter(l => l.speaker === 'PHIL').length
  const jimCount  = lines.filter(l => l.speaker === 'JIM').length
  const adsCount  = summary?.ads?.length || 0
  const assetsCount = summary?.assets?.length || 0

  const status = activeEp?.status || 'draft'
  const hasAudio = status === 'completed' || activeEp?.has_audio

  return (
    <div className="tab-body">
      {/* Left: episode picker */}
      <div className="pane-left">
        <SectionHead label="Episode" />
        <div className="scrollable">
          {episodes.map(ep => {
            const id = ep.episode_id || ep.id
            return (
              <div key={id} className={`ep-row ${epId === id ? 'active' : ''}`} onClick={() => selectEp(ep)}>
                <div className="ep-num">EP {String(id).padStart(3,'0')}</div>
                <div className="ep-title">{ep.title || id}</div>
                <div className="ep-meta">
                  <Badge type={ep.status === 'completed' ? 'green' : 'steel'}>{ep.status || 'draft'}</Badge>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Center: social actions */}
      <div className="pane-main">
        <div style={{ padding:'1.2rem 1.4rem', borderBottom:'1px solid var(--rim)', flexShrink:0 }}>
          <div className="font-display" style={{ fontSize:'1.6rem', letterSpacing:'.07em', color:'var(--bone)', marginBottom:'.4rem' }}>
            {activeEp?.title || 'Select an episode'}
          </div>
          {activeEp && (
            <div style={{ display:'flex', alignItems:'center', gap:'.5rem', flexWrap:'wrap' }}>
              <Badge type={hasAudio ? 'green' : 'steel'}>{hasAudio ? '✓ HAS AUDIO' : 'NO AUDIO'}</Badge>
              <Badge type={status === 'completed' ? 'green' : 'gold'}>{status.toUpperCase()}</Badge>
              <span className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)' }}>{lines.length} lines · {adsCount} ads · {assetsCount} assets</span>
            </div>
          )}
        </div>

        <div className="scrollable" style={{ padding:'1.2rem' }}>
          {!activeEp && <Empty msg="← Select an episode" />}

          {activeEp && (
            <>
              {/* Stat grid */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:'.5rem', marginBottom:'1.2rem' }}>
                <StatBox val={lines.length} label="Script Lines" />
                <StatBox val={philCount}    label="Phil Lines" />
                <StatBox val={jimCount}     label="Jim Lines" />
                <StatBox val={adsCount}     label="Ads" />
                <StatBox val={assetsCount}  label="Assets" />
              </div>

              {/* Audio section */}
              <div style={{ background:'var(--panel)', border:'1px solid var(--rim)', padding:'1rem', marginBottom:'1rem' }}>
                <div className="section-label" style={{ marginBottom:'.7rem' }}>Final Audio</div>
                <audio controls style={{ width:'100%', marginBottom:'.75rem' }} src={api.audioUrl(epId)} />
                <div style={{ display:'flex', gap:'.5rem', flexWrap:'wrap' }}>
                  <a href={api.audioUrl(epId)} download>
                    <button className="btn btn-gold"><Download size={11}/> DOWNLOAD final.mp3</button>
                  </a>
                  <button className="btn btn-steel btn-sm" onClick={() => window.open(api.audioUrl(epId))}>
                    OPEN IN BROWSER
                  </button>
                </div>
                <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)', marginTop:'.5rem' }}>
                  /audio/{epId}/final.mp3
                </div>
              </div>

              {/* Social package */}
              <div style={{ background:'var(--panel)', border:'1px solid var(--rim)', padding:'1rem', marginBottom:'1rem' }}>
                <div className="section-label" style={{ marginBottom:'.5rem' }}>Social Package</div>
                <p style={{ fontSize:'.78rem', color:'var(--dim)', lineHeight:1.55, marginBottom:'.9rem' }}>
                  Generates show notes, social captions, clip timestamps, and hashtag sets. Output saved to{' '}
                  <span className="font-mono" style={{ color:'var(--gold)', fontSize:'.62rem' }}>social/generated/{epId}/</span>
                </p>
                <button className="btn btn-solid btn-lg" onClick={generateSocial} disabled={generating}>
                  {generating ? <Spinner size={12}/> : <Share2 size={12}/>}
                  {generating ? 'GENERATING...' : 'GENERATE SOCIAL PACKAGE'}
                </button>
              </div>

              {/* Result */}
              {socialResult && (
                <div style={{ background:'var(--surface)', border:'1px solid var(--green)', padding:'1rem' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'.5rem', marginBottom:'.7rem' }}>
                    <CheckCircle size={13} style={{ color:'var(--green)' }}/>
                    <span className="font-mono" style={{ fontSize:'.6rem', color:'var(--green)', letterSpacing:'.1em' }}>SOCIAL PACKAGE READY</span>
                  </div>
                  <pre style={{ fontFamily:'DM Mono,monospace', fontSize:'.6rem', color:'var(--dim)', lineHeight:1.6, whiteSpace:'pre-wrap', wordBreak:'break-all' }}>
                    {JSON.stringify(socialResult, null, 2)}
                  </pre>
                </div>
              )}

              {/* Destinations */}
              <div style={{ marginTop:'1rem' }}>
                <div className="section-label" style={{ marginBottom:'.6rem' }}>Output Destinations</div>
                {[
                  { label:'Final Audio',   path:`/audio/${epId}/final.mp3`,          status:'file' },
                  { label:'Social Assets', path:`social/generated/${epId}/`,          status:'dir' },
                  { label:'Script JSON',   path:`/api/episodes/${epId}/export?format=json`, status:'api' },
                  { label:'Script TXT',    path:`/api/episodes/${epId}/export?format=txt`,  status:'api' },
                  { label:'SRT Captions',  path:`/api/episodes/${epId}/export?format=srt`,  status:'api' },
                ].map((d, i) => (
                  <div key={i} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'.5rem .7rem', border:'1px solid var(--rim)', marginBottom:'.35rem', background:'var(--panel)' }}>
                    <div>
                      <div style={{ fontSize:'.78rem', fontWeight:700 }}>{d.label}</div>
                      <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)' }}>{d.path}</div>
                    </div>
                    <Badge type={d.status === 'api' ? 'blue' : 'steel'}>{d.status.toUpperCase()}</Badge>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right panel: quick info */}
      <div className="pane-right">
        <SectionHead label="Status" />
        <div style={{ padding:'.9rem 1rem' }}>
          {!activeEp && <Empty msg="Select episode" />}
          {activeEp && (
            <div style={{ display:'flex', flexDirection:'column', gap:'.55rem' }}>
              {[
                { label:'Episode ID', val: epId },
                { label:'Status',     val: status },
                { label:'Duration',   val: activeEp.target_duration ? Math.round(activeEp.target_duration/60)+'m' : '—' },
                { label:'Format',     val: activeEp.format || '—' },
                { label:'Has Audio',  val: hasAudio ? 'Yes' : 'No' },
              ].map(r => (
                <div key={r.label}>
                  <div className="section-label">{r.label}</div>
                  <div className="font-mono" style={{ fontSize:'.68rem', color:'var(--bone)', marginTop:'.15rem' }}>{String(r.val)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Toast {...toast} />
    </div>
  )
}
