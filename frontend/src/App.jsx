import React, { useState } from 'react'
import { Zap, Megaphone, Share2, Activity } from 'lucide-react'
import EpisodeTab from './tabs/EpisodeTab'
import AdTab      from './tabs/AdTab'
import SocialTab  from './tabs/SocialTab'
import SystemTab  from './tabs/SystemTab'

const TABS = [
  { id: 'episode', label: 'Episode Generation', Icon: Zap },
  { id: 'ads',     label: 'Ad Generation',       Icon: Megaphone },
  { id: 'social',  label: 'Social Media',         Icon: Share2 },
  { id: 'system',  label: 'System',               Icon: Activity },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('episode')

  return (
    <div className="app-shell">
      {/* Topbar */}
      <div className="topbar">
        <div className="logo-mark">
          <div className="logo-dot" />
          DANDY&nbsp;<span style={{ color: 'var(--bone)' }}>STUDIO</span>
        </div>
        <div className="font-mono" style={{ fontSize: '.58rem', letterSpacing: '.22em', color: 'var(--steel)', textTransform: 'uppercase' }}>
          EPISODE PRODUCTION CONSOLE
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
          <span className="font-mono" style={{ fontSize: '.52rem', color: 'var(--steel)' }}>v2.0</span>
          <div style={{ width: 1, height: 14, background: 'var(--rim)' }} />
          <span className="font-mono" style={{ fontSize: '.52rem', color: 'var(--steel)' }}>:5173 → :8000</span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="tab-bar">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`tab-pill ${activeTab === id ? 'active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={11} />
            {label}
          </button>
        ))}
      </div>

      {/* Tab body */}
      <div className="tab-body">
        {activeTab === 'episode' && <EpisodeTab />}
        {activeTab === 'ads'     && <AdTab />}
        {activeTab === 'social'  && <SocialTab />}
        {activeTab === 'system'  && <SystemTab />}
      </div>
    </div>
  )
}
