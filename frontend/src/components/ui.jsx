import React from 'react'
import { X } from 'lucide-react'

// ── Toast ──────────────────────────────────────────
export function Toast({ msg, show }) {
  return <div className={`toast ${show ? 'show' : ''}`}>{msg}</div>
}

// ── Modal ──────────────────────────────────────────
export function Modal({ title, onClose, children, footer, wide }) {
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={wide ? { maxWidth: 720 } : {}}>
        <div className="modal-head">
          <span className="modal-title">{title}</span>
          <button className="icon-btn" onClick={onClose}><X size={11} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

// ── Field ──────────────────────────────────────────
export function Field({ label, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label className="field-label">{label}</label>}
      {children}
    </div>
  )
}

// ── StatBox ────────────────────────────────────────
export function StatBox({ val, label, tone }) {
  return (
    <div className="stat-box">
      <div className={`stat-val ${tone || ''}`}>{val ?? '—'}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

// ── SectionHead ────────────────────────────────────
export function SectionHead({ label, children }) {
  return (
    <div className="section-head">
      <span className="section-label">{label}</span>
      <div className="gap-row">{children}</div>
    </div>
  )
}

// ── Spinner ────────────────────────────────────────
export function Spinner({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ animation: 'spin 0.8s linear infinite' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeDasharray="40" strokeDashoffset="30" strokeLinecap="round" />
    </svg>
  )
}

// ── Empty ──────────────────────────────────────────
export function Empty({ msg = 'Nothing here yet' }) {
  return (
    <div style={{ padding: '2rem 1rem', textAlign: 'center' }}>
      <div className="font-mono" style={{ fontSize: '.55rem', color: 'var(--steel)', letterSpacing: '.2em' }}>{msg}</div>
    </div>
  )
}

// ── Badge ──────────────────────────────────────────
export function Badge({ type, children }) {
  return <span className={`badge badge-${type}`}>{children}</span>
}

// ── Divider ────────────────────────────────────────
export function Divider() {
  return <div className="divider" style={{ margin: '.65rem 0' }} />
}
