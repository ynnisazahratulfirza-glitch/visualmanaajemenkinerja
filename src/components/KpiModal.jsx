import React, { useEffect } from 'react'
import { getStatusClass, getStatusLabel, getIndicatorConfig } from '../data/sheetConfig'
import { fmt } from '../services/excelParser'
import ChartBar from './ChartBar'

// Parse baris ULP dari sheet — simple & safe
function parseULPRows(rows) {
  if (!rows || rows.length < 2) return []

  const nv = v => {
    if (v === '' || v === null || v === undefined) return null
    if (typeof v === 'number') return v
    const n = parseFloat(String(v).replace(/,/g,'.').replace(/[^0-9.\-]/g,''))
    return isNaN(n) ? null : n
  }

  // Cari baris header
  let headerIdx = 0
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const txt = (rows[r] || []).join(' ').toLowerCase()
    if (txt.includes('ulp') && txt.includes('target')) { headerIdx = r; break }
  }

  // Dari header, cari indeks kolom: col2=TargetDes, col3=TargetBulan, col4=Real, col5=%, col6=GAP
  // Sheet format: NO | ULP | Target Des | Target [Bulan] | Realisasi [Bulan] | % | GAP
  const result = []
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r]
    if (!row) continue
    const ulp = String(row[1] ?? '').trim()
    if (!ulp || ulp.toLowerCase().includes('total') || ulp.toLowerCase().includes('up3')) continue

    const targetDes  = nv(row[2])
    const targetSept = nv(row[3])
    const realisasi  = nv(row[4])
    let   pct        = nv(row[5])
    if (pct !== null && pct > 0 && pct <= 1) pct = pct * 100
    if ((pct === null || pct === 0) && targetSept && realisasi) pct = (realisasi / targetSept) * 100
    const gap = nv(row[6])

    if (targetDes === null && targetSept === null && realisasi === null) continue

    result.push({ no: row[0], ulp, targetDes, targetSept, realisasi, pct: pct ?? 0, gap })
  }
  return result
}

export default function KpiModal({ open, onClose, sheetName, sheet, indicatorLabel, indicatorIdx, summary }) {
  // Tutup dengan Esc
  useEffect(() => {
    if (!open) return
    const handler = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  const cfg        = getIndicatorConfig(indicatorLabel, indicatorIdx)
  const pct        = summary?.pct ?? 0
  const status     = getStatusClass(pct)
  const colorMap   = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
  const color      = colorMap[status]

  // Ambil data ULP dari sheet yang sesuai
  const ulpRows    = sheet ? parseULPRows(sheet.rows) : []
  const validULP   = ulpRows.filter(r => r.ulp && !r.ulp.toLowerCase().includes('total'))

  // Data untuk bar chart
  const chartLabels  = validULP.map(r => r.ulp)
  const chartTargets = validULP.map(r => r.targetSept ?? r.targetDes ?? 0)
  const chartReals   = validULP.map(r => r.realisasi ?? 0)
  const chartPcts    = validULP.map(r => parseFloat((r.pct || 0).toFixed(2)))

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>

        {/* Header modal */}
        <div className="modal-header" style={{ background: `linear-gradient(135deg, #001a5e, ${cfg.color})` }}>
          <div className="modal-title-wrap">
            <div className="modal-num">{indicatorIdx + 1}</div>
            <div>
              <div className="modal-title">{indicatorLabel}</div>
              <div className="modal-satuan">{summary?.satuan || cfg.satuan} &nbsp;·&nbsp; <span style={{fontSize:11,opacity:0.75}}>Sheet: {sheetName || '—'}</span></div>
            </div>
          </div>
          <div className="modal-kpi-summary">
            <div className="modal-kpi-item">
              <span className="mki-label">Realisasi Sep</span>
              <span className="mki-val">{fmt(summary?.real)}</span>
            </div>
            <div className="modal-kpi-item">
              <span className="mki-label">Target Sep</span>
              <span className="mki-val">{fmt(summary?.targetSep)}</span>
            </div>
            <div className="modal-kpi-item">
              <span className="mki-label">% Pencapaian</span>
              <span className="mki-val" style={{ color: '#FFD700', fontSize: 20, fontWeight: 900 }}>
                {pct.toFixed(2)}%
              </span>
            </div>
            <div className="modal-kpi-item">
              <span className="mki-label">GAP</span>
              <span className="mki-val" style={{ color: (summary?.gap ?? 0) < 0 ? '#f87171' : '#4ade80' }}>
                {fmt(summary?.gap)}
              </span>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {/* Tabel per ULP */}
          {validULP.length > 0 ? (
            <>
              <div className="modal-section-title">📊 Realisasi per ULP — {sheetName}</div>
              <div className="modal-table-wrap">
                <table className="modal-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>ULP</th>
                      <th>Target Des 2026</th>
                      <th>Target Sept 2026</th>
                      <th>Realisasi Sept 2026</th>
                      <th>% Pencapaian</th>
                      <th>GAP s.d Des 2026</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validULP.map((row, i) => {
                      const s     = getStatusClass(row.pct)
                      const clrM  = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
                      const c     = clrM[s]
                      return (
                        <tr key={i}>
                          <td className="mt-no">{i + 1}</td>
                          <td className="mt-ulp">{row.ulp}</td>
                          <td className="mt-num">{fmt(row.targetDes)}</td>
                          <td className="mt-num">{fmt(row.targetSept)}</td>
                          <td className="mt-num">{fmt(row.realisasi)}</td>
                          <td className="mt-pct">
                            <div className="mt-pct-row">
                              <div className="mt-bar-bg">
                                <div className="mt-bar-fill" style={{ width: `${Math.min(row.pct,100)}%`, background: c }} />
                              </div>
                              <span style={{ color: c, fontWeight: 700, minWidth: 52 }}>
                                {row.pct.toFixed(2)}%
                              </span>
                            </div>
                          </td>
                          <td className="mt-num" style={{ color: (row.gap??0) < 0 ? '#dc2626' : '#16a34a', fontWeight: 700 }}>
                            {fmt(row.gap)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  {/* Baris total */}
                  {(() => {
                    const totalRow = (sheet?.rows || []).find(r => {
                      const t = `${r[0]}${r[1]}`.toLowerCase()
                      return t.includes('total') || t.includes('up3') || t.includes('jumlah')
                    })
                    if (!totalRow) return null
                    const nv = v => { const n = parseFloat(String(v??'').replace(/[,%]/g,'')); return isNaN(n) ? null : n }
                    const tDes  = nv(totalRow[2])
                    const tSep  = nv(totalRow[3])
                    const tReal = nv(totalRow[4])
                    let   tPct  = nv(totalRow[5])
                    if (!tPct && tSep) tPct = (tReal/tSep)*100
                    const tGap  = nv(totalRow[6])
                    const s     = getStatusClass(tPct||0)
                    const clrM  = { tercapai: '#16a34a', mendekati: '#d97706', belum: '#dc2626' }
                    const c     = clrM[s]
                    return (
                      <tfoot>
                        <tr className="mt-total-row">
                          <td colSpan={2} style={{ fontWeight: 800, textAlign: 'center' }}>TOTAL</td>
                          <td className="mt-num" style={{ fontWeight: 800 }}>{fmt(tDes)}</td>
                          <td className="mt-num" style={{ fontWeight: 800 }}>{fmt(tSep)}</td>
                          <td className="mt-num" style={{ fontWeight: 800 }}>{fmt(tReal)}</td>
                          <td className="mt-pct">
                            <div className="mt-pct-row">
                              <div className="mt-bar-bg">
                                <div className="mt-bar-fill" style={{ width: `${Math.min(tPct||0,100)}%`, background: c }} />
                              </div>
                              <span style={{ color: c, fontWeight: 900, minWidth: 52 }}>
                                {(tPct||0).toFixed(2)}%
                              </span>
                            </div>
                          </td>
                          <td className="mt-num" style={{ color: (tGap??0)<0?'#dc2626':'#16a34a', fontWeight: 800 }}>
                            {fmt(tGap)}
                          </td>
                        </tr>
                      </tfoot>
                    )
                  })()}
                </table>
              </div>

              {/* Bar Chart */}
              {chartLabels.length > 0 && (
                <div className="modal-chart-wrap">
                  <div className="modal-section-title">📈 Grafik Pencapaian per ULP</div>
                  <div style={{ height: 220 }}>
                    <ChartBar
                      title=""
                      labels={chartLabels}
                      targets={chartTargets}
                      reals={chartReals}
                      pcts={chartPcts}
                      color={cfg.color}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="modal-empty">
              Tidak ada data per ULP untuk indikator ini.
              <br />
              <small>Sheet yang digunakan: <strong>{sheetName || '—'}</strong></small>
              <br />
              <small style={{ color: '#9ca3af' }}>
                (Pastikan nama sheet di Excel mengandung kata kunci yang sesuai indikator)
              </small>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
