import React, { useState } from 'react'
import DataTable from './DataTable'
import PipelineTable from './PipelineTable'
import KwhTable from './KwhTable'
import { SHEET_CONFIG, getStatusClass, getStatusLabel, getIndicatorConfig } from '../data/sheetConfig'
import { fmt } from '../services/excelParser'
// Untuk polaritas Negatif: GAP negatif = BAIK (hijau), positif = BURUK (merah)
// Untuk polaritas Positif: GAP positif = BAIK (hijau), negatif = BURUK (merah)
function gapColor(gap, polaritas) {
  const isNegatif = String(polaritas).toLowerCase().includes('negatif')
  const isBaik = isNegatif ? (gap || 0) <= 0 : (gap || 0) >= 0
  return isBaik ? '#16a34a' : '#dc2626'
}

// ---------------------------------------------------------------
// Tabel Progress Tahunan (format baru) — pakai data dari tabel Progress
// ---------------------------------------------------------------
function ProgressTable({ data }) {
  if (!data || data.length === 0) return (
    <div className="empty-box">Tidak ada data progress.</div>
  )

  return (
    <div className="prog-table-wrap">
      <table className="prog-table">
        <thead>
          <tr>
            <th>No</th>
            <th>Indikator</th>
            <th>Satuan</th>
            <th>Target 2026</th>
            <th>Realisasi s.d Sep</th>
            <th>% Capaian</th>
            <th>GAP</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => {
            const pct    = row.pct || 0
            const status = getStatusClass(pct)
            const colorMap = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
            const color  = colorMap[status]
            const bar    = Math.min(pct, 100)

            return (
              <tr key={i}>
                <td className="prog-no">{i + 1}</td>
                <td><div className="prog-name">{row.indikator}</div></td>
                <td className="prog-num" style={{ textAlign: 'center' }}>{row.satuan}</td>
                <td className="prog-num">{fmt(row.target2026)}</td>
                <td className="prog-num">{fmt(row.real2026)}</td>
                <td className="prog-pct">
                  <div className="prog-bar-row">
                    <div className="prog-bar-bg">
                      <div className="prog-bar-fill" style={{ width: `${bar}%`, background: color }} />
                    </div>
                    <span style={{ color, fontWeight: 700 }}>{pct.toFixed(2)}%</span>
                  </div>
                </td>
                <td className="prog-num" style={{ color: gapColor(row.gap, row.polaritas), fontWeight: 700 }}>
                  {fmt(row.gap)}
                </td>                <td>
                  <span className={`prog-badge prog-badge-${status}`}>{getStatusLabel(pct)}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------
// Tabel Realisasi Bulanan — format 2 baris per indikator (Target + Realisasi)
// ---------------------------------------------------------------
function BulananTable({ indicators, monthNames }) {
  if (!indicators || indicators.length === 0) return (
    <div className="empty-box">Tidak ada data bulanan.</div>
  )

  const bulanLabels = (monthNames || []).slice(0, 12)
  // Cari bulan terakhir yang ada datanya
  let maxBulan = 0
  indicators.forEach(ind => {
    ;(ind.bulanan || []).forEach((v, i) => { if (v !== null && v !== 0) maxBulan = Math.max(maxBulan, i + 1) })
    ;(ind.targetBulanan || []).forEach((v, i) => { if (v !== null && v !== 0) maxBulan = Math.max(maxBulan, i + 1) })
  })
  const activeBulan = bulanLabels.slice(0, Math.max(maxBulan, 9))

  return (
    <div className="prog-table-wrap">
      <table className="prog-table bul-table">
        <thead>
          <tr>
            <th rowSpan={2}>No</th>
            <th rowSpan={2}>Indikator</th>
            <th rowSpan={2}>Sat</th>
            <th colSpan={activeBulan.length} style={{ textAlign:'center', background:'#1565c0' }}>Realisasi Bulanan 2026</th>
            <th rowSpan={2}>Target s.d Sep</th>
            <th rowSpan={2}>Real s.d Sep</th>
            <th rowSpan={2}>%</th>
            <th rowSpan={2}>GAP</th>
            <th rowSpan={2}>Status</th>
          </tr>
          <tr>
            {activeBulan.map((b, i) => <th key={i}>{b}</th>)}
          </tr>
        </thead>
        <tbody>
          {indicators.map((ind, i) => {
            const pct    = ind.pct || 0
            const status = getStatusClass(pct)
            const colorMap = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
            const color  = colorMap[status]

            return (
              <React.Fragment key={i}>
                {/* Baris Target */}
                <tr className="bul-row-target">
                  <td className="prog-no" rowSpan={2}>{i + 1}</td>
                  <td rowSpan={2}>
                    <div className="prog-name">{ind.indikator}</div>
                    <div style={{ fontSize:'9px', color:'#6b7280' }}>{ind.satuan}</div>
                  </td>
                  <td className="bul-label">Target</td>
                  {activeBulan.map((_, bi) => {
                    // targetBulanan dari col 6-17, fallback targetSd/12 per bulan
                    const tBul = ind.targetBulanan || []
                    const v = tBul[bi] !== undefined ? tBul[bi] : null
                    return (
                      <td key={bi} className="prog-num bul-cell-target" style={{ fontSize:'10px' }}>
                        {v !== null && v !== undefined && v !== 0 ? fmt(v) : '—'}
                      </td>
                    )
                  })}
                  <td className="prog-num" rowSpan={2}>{fmt(ind.targetSd)}</td>
                  <td className="prog-num" rowSpan={2}>{fmt(ind.realSd)}</td>
                  <td rowSpan={2} style={{ color, fontWeight:700, textAlign:'right', whiteSpace:'nowrap' }}>{pct.toFixed(1)}%</td>
                  <td rowSpan={2} className="prog-num" style={{ color: gapColor(ind.gap, ind.polaritas), fontWeight:700 }}>
                    {fmt(ind.gap)}
                  </td>
                  <td rowSpan={2}>
                    <span className={`prog-badge prog-badge-${status}`}>{getStatusLabel(pct)}</span>
                  </td>
                </tr>
                {/* Baris Realisasi */}
                <tr className="bul-row-real">
                  <td className="bul-label bul-label-real">Realisasi</td>
                  {activeBulan.map((_, bi) => {
                    const v = (ind.bulanan || [])[bi]
                    return (
                      <td key={bi} className="prog-num bul-cell-real" style={{ fontSize:'10px' }}>
                        {v !== null && v !== undefined && v !== 0 ? fmt(v) : '—'}
                      </td>
                    )
                  })}
                </tr>
              </React.Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------
// Komponen utama
// ---------------------------------------------------------------
export default function TabsSection({ sheets, kwhData, onKwhLoad }) {
  const [activeTab, setActiveTab]     = useState('progress')
  const [activeSheet, setActiveSheet] = useState(0)

  if (!sheets || sheets.length === 0) return null

  const isNewFormat = sheets[0].indicators

  if (isNewFormat) {
    const sheet      = sheets[0]
    const indicators = sheet.indicators || []
    const progress   = sheet.progress   || []
    const monthNames = sheet.monthNames || []
    const allSheets  = sheet.allSheets  || [sheet]  // semua sheet dari workbook

    const tabs = [
      { id: 'progress',  label: '📊 Progress Tahunan 2026' },
      { id: 'bulanan',   label: '📅 Realisasi Bulanan' },
      { id: 'pipeline',  label: '🏢 Calon Pelanggan' },
      { id: 'kwh',       label: '⚡ KWh Bulanan' },
      { id: 'raw',       label: '📋 Data Mentah' },
    ]

    return (
      <div className="bottom-section-full">
        <div className="section-header2">
          {tabs.map(t => (
            <button
              key={t.id}
              className={`tab-btn2${activeTab === t.id ? ' active' : ''}`}
              onClick={() => setActiveTab(t.id)}
              style={{ marginRight: 6 }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="tab-body2" style={{ overflowX: 'auto' }}>
          {activeTab === 'progress'  && <ProgressTable data={progress} />}
          {activeTab === 'bulanan'   && <BulananTable indicators={indicators} monthNames={monthNames} />}
          {activeTab === 'pipeline'  && <PipelineTable allSheets={allSheets} />}
          {activeTab === 'kwh'       && <KwhTable kwhData={kwhData} onLoad={onKwhLoad} />}
          {activeTab === 'raw'       && (
            <div>
              <div className="tab-bar2" style={{ marginBottom: 8 }}>
                {allSheets.map((s, i) => (
                  <button
                    key={i}
                    className={`tab-btn2${activeSheet === i ? ' active' : ''}`}
                    onClick={() => setActiveSheet(i)}
                  >
                    {s.sheetName}
                  </button>
                ))}
              </div>
              <DataTable rows={allSheets[activeSheet]?.rows} />
            </div>
          )}
        </div>
      </div>
    )
  }

  // Format lama
  return (
    <div className="bottom-section">
      <div className="bottom-left">
        <div className="section-header2">
          📊 Progress Pencapaian Target Tahunan 2026
          <span className="sh-sub">(s.d. {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })})</span>
        </div>
        <div className="prog-table-wrap">
          <table className="prog-table">
            <thead>
              <tr>
                <th>No</th><th>Indikator</th><th>Target Des</th>
                <th>Target Sep</th><th>Realisasi</th><th>% Capaian</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sheets.map((sheet, i) => {
                const cfg    = SHEET_CONFIG[sheet.sheetName] || { label: sheet.sheetName, satuan: '' }
                const sum    = sheet.summary
                const pct    = sum?.pct ?? 0
                const status = getStatusClass(pct)
                const colorMap = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
                const color  = colorMap[status]
                const bar    = Math.min(pct, 100)
                return (
                  <tr key={i}>
                    <td className="prog-no">{i + 1}</td>
                    <td>
                      <div className="prog-name">{cfg.label}</div>
                      <div className="prog-satuan">{cfg.satuan}</div>
                    </td>
                    <td className="prog-num">{fmt(sum?.targetDes)}</td>
                    <td className="prog-num">{fmt(sum?.targetSep)}</td>
                    <td className="prog-num">{fmt(sum?.real)}</td>
                    <td className="prog-pct">
                      <div className="prog-bar-row">
                        <div className="prog-bar-bg">
                          <div className="prog-bar-fill" style={{ width: `${bar}%`, background: color }} />
                        </div>
                        <span style={{ color }}>{pct.toFixed(2)}%</span>
                      </div>
                    </td>
                    <td>
                      <span className={`prog-badge prog-badge-${status}`}>{getStatusLabel(pct)}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bottom-right">
        <div className="section-header2">📋 Data Detail per Sheet</div>
        <div className="tab-bar2">
          {sheets.map((s, i) => (
            <button
              key={s.sheetName}
              className={`tab-btn2${activeSheet === i ? ' active' : ''}`}
              onClick={() => setActiveSheet(i)}
            >
              {SHEET_CONFIG[s.sheetName]?.label || s.sheetName}
            </button>
          ))}
        </div>
        <div className="tab-body2">
          <DataTable rows={sheets[activeSheet]?.rows} />
        </div>
      </div>
    </div>
  )
}