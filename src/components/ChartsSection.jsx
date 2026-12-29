import React from 'react'
import ChartBar  from './ChartBar'
import ChartLine from './ChartLine'
import { SHEET_CONFIG, getIndicatorConfig } from '../data/sheetConfig'
import { extractULPData } from '../services/excelParser'

export default function ChartsSection({ sheets }) {
  if (!sheets || sheets.length === 0) return null

  const isNewFormat = sheets[0].indicators

  if (isNewFormat) {
    const indicators = sheets[0].indicators || []
    const monthNames = sheets[0].monthNames || []

    if (indicators.length === 0) return null

    return (
      <section className="charts-section">
        <div className="section-header2">📊 Grafik Realisasi Bulanan per Indikator</div>
        <div className="charts-grid">
          {indicators.map((ind, idx) => {
            const cfg    = getIndicatorConfig(ind.indikator, idx)
            const labels = (ind.monthNames && ind.monthNames.length > 0)
              ? ind.monthNames
              : monthNames

            const realBulanan   = ind.bulanan       || []
            const targetBulanan = ind.targetBulanan || []
            const isNegatif     = (ind.polaritas || '').toLowerCase().includes('negatif')

            // Tampilkan semua 12 bulan (Jan-Des)
            // Bulan yang ada target tampil, realisasi kosong = 0
            const allLabels  = labels.slice(0, 12)
            const allTargets = allLabels.map((_, i) => targetBulanan[i] || 0)
            const allReals   = allLabels.map((_, i) => realBulanan[i]   || 0)

            // Kalau semua target 0, skip indikator ini
            if (allTargets.every(t => t === 0)) return null

            const activeLabels  = allLabels
            const activeTargets = allTargets
            const activeReals   = allReals

            // Hitung warna per bulan berdasarkan pencapaian
            // Untuk indikator Negatif: realisasi < target = BAIK (hijau)
            const activePcts = activeReals.map((r, i) => {
              const t = activeTargets[i]
              if (!t) return 100
              if (isNegatif) {
                // Makin kecil dari target makin baik
                return parseFloat(((t / Math.max(r, 0.001)) * 100).toFixed(2))
              }
              return parseFloat(((r / t) * 100).toFixed(2))
            })

            return (
              <ChartBar
                key={idx}
                title={`${ind.indikator} (${ind.satuan})`}
                labels={activeLabels}
                targets={activeTargets}
                reals={activeReals}
                pcts={activePcts}
                color={cfg.color}
                isNegatif={isNegatif}
              />
            )
          })}
        </div>
      </section>
    )
  }

  // Format lama
  const barLines = []
  sheets.forEach(sheet => {
    const cfg = SHEET_CONFIG[sheet.sheetName] || { label: sheet.sheetName, color: '#003087', hasMonthly: false }
    const ulp = extractULPData(sheet.rows)

    if (ulp.labels.length > 0) {
      barLines.push(
        <ChartBar
          key={`bar-${sheet.sheetName}`}
          title={`${cfg.label} — Per ULP`}
          labels={ulp.labels}
          targets={ulp.targets}
          reals={ulp.reals}
          pcts={ulp.pcts}
          color={cfg.color}
        />
      )
    }

    if (cfg.hasMonthly && sheet.monthly && sheet.monthly.labels.length > 0) {
      barLines.push(
        <ChartLine
          key={`line-${sheet.sheetName}`}
          title={`${cfg.label} — Tren Bulanan`}
          labels={sheet.monthly.labels}
          targetVals={sheet.monthly.targetVals}
          realVals={sheet.monthly.realVals}
          color={cfg.color}
        />
      )
    }
  })

  if (barLines.length === 0) return null

  return (
    <section className="charts-section">
      <div className="section-header2">📊 Grafik Realisasi per ULP &amp; Tren Bulanan</div>
      <div className="charts-grid">{barLines}</div>
    </section>
  )
}
