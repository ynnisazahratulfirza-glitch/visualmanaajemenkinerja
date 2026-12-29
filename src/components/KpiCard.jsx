import React from 'react'
import { getStatusClass, getStatusLabel } from '../data/sheetConfig'
import { fmt } from '../services/excelParser'

// Donut SVG sederhana tanpa Chart.js untuk tampilan kompak ala gambar
function DonutRing({ pct, color }) {
  const capped = Math.min(Math.max(pct, 0), 100)
  const r = 34
  const circ = 2 * Math.PI * r
  const dash = (capped / 100) * circ
  const trackColor = '#d1d9e6'

  return (
    <svg width="88" height="88" viewBox="0 0 88 88" style={{ transform: 'rotate(-90deg)' }}>
      <circle cx="44" cy="44" r={r} fill="none" stroke={trackColor} strokeWidth="9" />
      <circle
        cx="44" cy="44" r={r}
        fill="none"
        stroke={color}
        strokeWidth="9"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 1s ease' }}
      />
    </svg>
  )
}

export default function KpiCard({ index, config, summary, onClick }) {
  const pct    = summary?.pct ?? 0
  const status = getStatusClass(pct)

  const colorMap = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
  const color    = colorMap[status]

  const icons = ['⚡','🔌','➕','💰','📊','📱','🔁','💳','📋']
  const icon  = icons[(index - 1) % icons.length]

  return (
    <div
      className={`kpi-card2 kpi-${status}${onClick ? ' kpi-clickable' : ''}`}
      onClick={onClick}
      title={onClick ? 'Klik untuk lihat detail per ULP' : ''}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? e => { if (e.key === 'Enter' || e.key === ' ') onClick() } : undefined}
    >
      <div className="kpi2-header">
        <div className="kpi2-index-wrap">
          <span className="kpi2-num">{index}</span>
          <span className="kpi2-icon">{icon}</span>
        </div>
        <div className="kpi2-label">{config.label}</div>
        <div className="kpi2-satuan">({config.satuan})</div>
      </div>

      <div className="kpi2-donut-wrap">
        <DonutRing pct={pct} color={color} />
        <div className="kpi2-donut-center">
          <div className="kpi2-pct" style={{ color }}>{pct.toFixed(2)}%</div>
          <div className="kpi2-pct-label">Pencapaian</div>
        </div>
      </div>

      <div className="kpi2-vals">
        <div className="kpi2-val-row">
          <span className="kpi2-vl">Realisasi Sep</span>
          <span className="kpi2-vv">{fmt(summary?.real)}</span>
        </div>
        <div className="kpi2-val-row">
          <span className="kpi2-vl">Target Sep</span>
          <span className="kpi2-vv">{fmt(summary?.targetSep)}</span>
        </div>
        <div className="kpi2-val-row kpi2-sep-line">
          <span className="kpi2-vl">Target Des</span>
          <span className="kpi2-vv">{fmt(summary?.targetDes)}</span>
        </div>
      </div>
      <div className="kpi2-status-bar" style={{ background: color }}>
        {getStatusLabel(pct)}
      </div>
    </div>
  )
}
