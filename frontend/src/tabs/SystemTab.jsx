import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Activity, Settings, Server, Mic } from 'lucide-react'
import { api } from '../lib/api'
import { SectionHead, Spinner, Empty, Badge, Toast } from '../components/ui'
import { useToast } from '../hooks/useToast'

function HealthDot({ status }) {
  const cls = status === 'ok' || status === 'healthy' ? 'health-ok'
    : status === 'warn' || status === 'degraded' ? 'health-warn'
    : 'health-err'
  return <div className={`health-dot ${cls}`} />
}

function KVRow({ label, val, gold }) {
  return (
    <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', padding:'.45rem 0', borderBottom:'1px solid var(--rim)' }}>
      <span className="font-mono" style={{ fontSize:'.58rem', color:'var(--steel)' }}>{label}</span>
      <span className="font-mono" style={{ fontSize:'.58rem', color: gold ? 'var(--gold)' : 'var(--bone)', textAlign:'right', maxWidth:'60%', wordBreak:'break-all' }}>{val ?? '—'}</span>
    </div>
  )
}

export default function SystemTab() {
  const { toast, showToast } = useToast()
  const [health, setHealth] = useState(null)
  const [config, setConfig] = useState(null)
  const [voices, setVoices] = useState(null)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [h, c, v] = await Promise.allSettled([
        api.health(),
        api.configSummary(),
        api.voices(),
      ])
      if (h.status === 'fulfilled') setHealth(h.value)
      else setHealth({ error: h.reason?.message })

      if (c.status === 'fulfilled') setConfig(c.value)
      else setConfig({ error: c.reason?.message })

      if (v.status === 'fulfilled') setVoices(v.value)
      else setVoices(null)
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { refresh() }, [])

  const overallStatus = health?.status || health?.error ? (health.error ? 'err' : health.status) : 'unknown'

  return (
    <div className="tab-body">
      {/* Full-width layout - no sidebar needed */}
      <div style={{ flex:1, overflow:'hidden', display:'flex', flexDirection:'column' }}>
        {/* Header */}
        <div className="section-head">
          <div style={{ display:'flex', alignItems:'center', gap:'.7rem' }}>
            {health && <HealthDot status={overallStatus} />}
            <span className="font-display" style={{ fontSize:'1.2rem', letterSpacing:'.06em' }}>System Monitor</span>
            {health && <Badge type={overallStatus === 'ok' || overallStatus === 'healthy' ? 'green' : overallStatus === 'warn' ? 'gold' : 'red'}>
              {(health.status || health.error || 'unknown').toUpperCase()}
            </Badge>}
          </div>
          <button className="btn btn-steel btn-sm" onClick={refresh} disabled={loading}>
            {loading ? <Spinner size={11}/> : <RefreshCw size={10}/>} REFRESH
          </button>
        </div>

        <div className="scrollable" style={{ padding:'1.2rem' }}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'1rem', alignItems:'start' }}>

            {/* Health card */}
            <div style={{ background:'var(--panel)', border:'1px solid var(--rim)', overflow:'hidden' }}>
              <div style={{ padding:'.7rem .9rem', borderBottom:'1px solid var(--rim)', display:'flex', alignItems:'center', gap:'.5rem', background:'var(--surface)' }}>
                <Activity size={12} style={{ color:'var(--green)' }}/>
                <span className="font-mono" style={{ fontSize:'.56rem', letterSpacing:'.22em', color:'var(--steel)', textTransform:'uppercase' }}>Health</span>
              </div>
              <div style={{ padding:'.7rem .9rem' }}>
                {!health && <Empty msg="Loading..." />}
                {health?.error && (
                  <div className="font-mono" style={{ fontSize:'.62rem', color:'var(--red)' }}>
                    Backend unreachable: {health.error}
                  </div>
                )}
                {health && !health.error && (
                  <>
                    <KVRow label="Status"     val={health.status}    gold />
                    <KVRow label="Mode"       val={health.mode} />
                    <KVRow label="Dashboard"  val={health.dashboard_reference} />
                    <KVRow label="TTS Runtime" val={health.tts_runtime} />
                    <KVRow label="Uptime"     val={health.uptime} />
                    <KVRow label="Version"    val={health.version} />
                    {health.episodes_count !== undefined && <KVRow label="Episodes" val={health.episodes_count} />}
                  </>
                )}
              </div>
            </div>

            {/* Config card */}
            <div style={{ background:'var(--panel)', border:'1px solid var(--rim)', overflow:'hidden' }}>
              <div style={{ padding:'.7rem .9rem', borderBottom:'1px solid var(--rim)', display:'flex', alignItems:'center', gap:'.5rem', background:'var(--surface)' }}>
                <Settings size={12} style={{ color:'var(--gold)' }}/>
                <span className="font-mono" style={{ fontSize:'.56rem', letterSpacing:'.22em', color:'var(--steel)', textTransform:'uppercase' }}>Config Summary</span>
              </div>
              <div style={{ padding:'.7rem .9rem' }}>
                {!config && <Empty msg="Loading..." />}
                {config?.error && <div className="font-mono" style={{ fontSize:'.62rem', color:'var(--red)' }}>Error: {config.error}</div>}
                {config && !config.error && (
                  <>
                    {/* Project */}
                    {config.project && (
                      <>
                        <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--gold)', letterSpacing:'.18em', marginBottom:'.3rem', marginTop:'.2rem' }}>PROJECT</div>
                        {Object.entries(config.project).map(([k,v]) => <KVRow key={k} label={k} val={String(v)} />)}
                      </>
                    )}
                    {/* TTS */}
                    {config.tts && (
                      <>
                        <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--gold)', letterSpacing:'.18em', margin:'.55rem 0 .3rem' }}>TTS</div>
                        {Object.entries(config.tts).map(([k,v]) => <KVRow key={k} label={k} val={String(v)} />)}
                      </>
                    )}
                    {/* Voice keys */}
                    {config.voice_keys && (
                      <>
                        <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--gold)', letterSpacing:'.18em', margin:'.55rem 0 .3rem' }}>VOICE KEYS</div>
                        {(Array.isArray(config.voice_keys) ? config.voice_keys : Object.entries(config.voice_keys)).map((item, i) => (
                          Array.isArray(item)
                            ? <KVRow key={i} label={item[0]} val={item[1]} />
                            : <KVRow key={i} label={String(i)} val={String(item)} />
                        ))}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Proxy + Voices card */}
            <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
              {/* Backend info */}
              <div style={{ background:'var(--panel)', border:'1px solid var(--rim)', overflow:'hidden' }}>
                <div style={{ padding:'.7rem .9rem', borderBottom:'1px solid var(--rim)', display:'flex', alignItems:'center', gap:'.5rem', background:'var(--surface)' }}>
                  <Server size={12} style={{ color:'var(--blue)' }}/>
                  <span className="font-mono" style={{ fontSize:'.56rem', letterSpacing:'.22em', color:'var(--steel)', textTransform:'uppercase' }}>Connection</span>
                </div>
                <div style={{ padding:'.7rem .9rem' }}>
                  <KVRow label="Vite Dev"   val="http://localhost:5173" gold />
                  <KVRow label="API Proxy"  val="/api → 127.0.0.1:8000" />
                  <KVRow label="Audio"      val="/audio → 127.0.0.1:8000" />
                  <KVRow label="WebSocket"  val="/ws → ws://127.0.0.1:8000" />
                  <KVRow label="Start"      val="npm run dev" />
                </div>
              </div>

              {/* Voices */}
              <div style={{ background:'var(--panel)', border:'1px solid var(--rim)', overflow:'hidden' }}>
                <div style={{ padding:'.7rem .9rem', borderBottom:'1px solid var(--rim)', display:'flex', alignItems:'center', gap:'.5rem', background:'var(--surface)' }}>
                  <Mic size={12} style={{ color:'var(--purple)' }}/>
                  <span className="font-mono" style={{ fontSize:'.56rem', letterSpacing:'.22em', color:'var(--steel)', textTransform:'uppercase' }}>Voices</span>
                </div>
                <div style={{ padding:'.7rem .9rem', maxHeight:280, overflowY:'auto' }}>
                  {!voices && <Empty msg="Loading..." />}
                  {voices && (
                    <>
                      {voices.edge?.length > 0 && (
                        <>
                          <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--gold)', letterSpacing:'.18em', marginBottom:'.3rem' }}>EDGE TTS ({voices.edge.length})</div>
                          {voices.edge.slice(0, 12).map((v, i) => (
                            <div key={i} className="font-mono" style={{ fontSize:'.55rem', color:'var(--dim)', padding:'.2rem 0', borderBottom:'1px solid rgba(30,42,53,.5)' }}>
                              {v.voice || v.name || v}
                            </div>
                          ))}
                          {voices.edge.length > 12 && <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--steel)' }}>+ {voices.edge.length - 12} more</div>}
                        </>
                      )}
                      {voices.kokoro?.length > 0 && (
                        <>
                          <div className="font-mono" style={{ fontSize:'.5rem', color:'var(--rust)', letterSpacing:'.18em', margin:'.5rem 0 .3rem' }}>KOKORO ({voices.kokoro.length})</div>
                          {voices.kokoro.slice(0, 8).map((v, i) => (
                            <div key={i} className="font-mono" style={{ fontSize:'.55rem', color:'var(--dim)', padding:'.2rem 0', borderBottom:'1px solid rgba(30,42,53,.5)' }}>
                              {v.id || v.name || v}
                            </div>
                          ))}
                        </>
                      )}
                      {!voices.edge && !voices.kokoro && (
                        <div style={{ display:'flex', flexDirection:'column', gap:'.2rem' }}>
                          {(Array.isArray(voices) ? voices : Object.keys(voices)).map((v,i) => (
                            <div key={i} className="font-mono" style={{ fontSize:'.55rem', color:'var(--dim)' }}>{String(v)}</div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Raw JSON dump */}
          <div style={{ marginTop:'1rem' }}>
            <div className="section-label" style={{ marginBottom:'.5rem' }}>Raw Health Response</div>
            <div className="code-block">{health ? JSON.stringify(health, null, 2) : 'Loading...'}</div>
          </div>
          <div style={{ marginTop:'.75rem' }}>
            <div className="section-label" style={{ marginBottom:'.5rem' }}>Raw Config Response</div>
            <div className="code-block">{config ? JSON.stringify(config, null, 2) : 'Loading...'}</div>
          </div>
        </div>
      </div>

      <Toast {...toast} />
    </div>
  )
}
