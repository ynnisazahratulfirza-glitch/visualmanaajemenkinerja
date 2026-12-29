import React, { useState } from 'react'
import KpiCard  from './KpiCard'
import KpiModal from './KpiModal'
import { SHEET_CONFIG, getStatusClass, getIndicatorConfig } from '../data/sheetConfig'

// Pemetaan indikator ke nama sheet Excel
// Key = substring nama indikator (lowercase), value = substring nama sheet (lowercase)
const INDICATOR_SHEET_MAP = [
  { indKey: 'penjualan',           sheetKey: 'jual'    },
  { indKey: 'pelanggan',           sheetKey: 'plg'     },
  { indKey: 'penambahan pelanggan',sheetKey: 'plg'     },
  { indKey: 'daya tersambung',     sheetKey: 'bp'      },
  { indKey: 'penambahan daya',     sheetKey: 'bp'      },
  { indKey: 'biaya penyambungan',  sheetKey: 'bp'      },
  { indKey: 'tunggakan',           sheetKey: 'tunggak' },
  { indKey: 'saldo rata',          sheetKey: 'tunggak' },
  { indKey: 'pln mobile',          sheetKey: 'mobile'  },
  { indKey: 'transaksi',           sheetKey: 'mobile'  },
  { indKey: 'rupiah transaksi',    sheetKey: 'mobile'  },
  { indKey: 'pelunasan',           sheetKey: 'lun'     },
  { indKey: 'piutang',             sheetKey: 'lun'     },
  { indKey: 'ex-prr',              sheetKey: 'lun'     },
  { indKey: 'usulan',              sheetKey: 'usulan'  },
  { indKey: 'penghapusan',         sheetKey: 'usulan'  },
  { indKey: 'va',                  sheetKey: 'va'      },
  { indKey: 'listrik',             sheetKey: 'va'      },
]

// Cari sheet yang paling cocok untuk indikator tertentu
function findMatchingSheet(allSheets, indicatorLabel, indicatorIdx) {
  if (!allSheets || allSheets.length === 0) return null
  const lower = String(indicatorLabel).toLowerCase()

  // Sheet data = sheet yang bukan rekap/visual/calon
  const dataSheets = allSheets.filter(s => {
    const sn = s.sheetName.toLowerCase()
    return !sn.includes('visual') && !sn.includes('calon') && !sn.includes('rekap') && !sn.includes('summary')
  })

  // 1. Coba semua keyword dari INDICATOR_SHEET_MAP
  for (const { indKey, sheetKey } of INDICATOR_SHEET_MAP) {
    if (lower.includes(indKey)) {
      const found = dataSheets.find(s => s.sheetName.toLowerCase().includes(sheetKey))
      if (found) return found
    }
  }

  // 2. Coba match langsung: nama indikator mengandung kata dari nama sheet (atau sebaliknya)
  for (const s of dataSheets) {
    const sn = s.sheetName.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
    const words = sn.split(/\s+/).filter(w => w.length > 2)
    if (words.some(w => lower.includes(w))) return s
  }

  // 3. Fallback: urutan
  return dataSheets[indicatorIdx] || dataSheets[0] || null
}

export default function KpiSection({ sheets }) {
  const [modal, setModal] = useState(null) // { indikator, indicatorIdx, summary, sheet, sheetName }

  const isNewFormat = sheets && sheets.length > 0 && sheets[0].indicators

  const openModal = (indicatorLabel, indicatorIdx, summary) => {
    // allSheets tersimpan di sheets[0].allSheets (semua sheet dari workbook)
    const allSheetsRef = sheets[0]?.allSheets || sheets
    const matchedSheet = findMatchingSheet(allSheetsRef, indicatorLabel, indicatorIdx)
    setModal({
      indicatorLabel,
      indicatorIdx,
      summary,
      sheet:     matchedSheet,
      sheetName: matchedSheet?.sheetName || '—',
    })
  }

  if (!sheets || sheets.length === 0) {
    return (
      <section className="kpi-section">
        <div className="kpi-empty-grid">
          {[...Array(9)].map((_, i) => (
            <div key={i} className="kpi-card2 kpi-empty-placeholder">
              <div className="kpi2-header">
                <div className="kpi2-index-wrap">
                  <span className="kpi2-num">{i + 1}</span>
                </div>
              </div>
              <div className="kpi2-empty-msg">Upload Excel untuk menampilkan data</div>
            </div>
          ))}
        </div>
      </section>
    )
  }

  // ── FORMAT BARU (sheet rekap) ──
  if (isNewFormat) {
    const indicators = sheets[0].indicators || []

    return (
      <>
        <section className="kpi-section">
          <div className="kpi-grid2">
            {indicators.map((ind, idx) => {
              const cfg     = getIndicatorConfig(ind.indikator, idx)
              const summary = {
                real:        ind.realSd,       // Real s.d bulan berjalan (col 31)
                targetSep:   ind.targetSd,     // Target s.d bulan berjalan (col 30)
                targetDes:   ind.target2026,   // Target 2026 (col 5)
                pct:         ind.pct,          // % BULANAN dari col 32 — untuk donut & status
                gap:         ind.gap,          // GAP bulanan (col 33)
                satuan:      ind.satuan,
                status:      ind.status,
              }
              return (
                <KpiCard
                  key={idx}
                  index={idx + 1}
                  config={{ ...cfg, label: ind.indikator, satuan: ind.satuan }}
                  summary={summary}
                  onClick={() => openModal(ind.indikator, idx, summary)}
                />
              )
            })}
          </div>
        </section>

        {modal && (
          <KpiModal
            open
            onClose={() => setModal(null)}
            sheetName={modal.sheetName}
            sheet={modal.sheet}
            indicatorLabel={modal.indicatorLabel}
            indicatorIdx={modal.indicatorIdx}
            summary={modal.summary}
          />
        )}
      </>
    )
  }

  // ── FORMAT LAMA (per sheet per ULP) ──
  return (
    <>
      <section className="kpi-section">
        <div className="kpi-grid2">
          {sheets.map((sheet, idx) => {
            const cfg     = SHEET_CONFIG[sheet.sheetName] || { label: sheet.sheetName, satuan: '', color: '#003087' }
            const summary = { ...sheet.summary, satuan: cfg.satuan }
            return (
              <KpiCard
                key={sheet.sheetName}
                index={idx + 1}
                config={cfg}
                summary={summary}
                onClick={() => openModal(cfg.label, idx, summary)}
              />
            )
          })}
        </div>
      </section>

      {modal && (
        <KpiModal
          open
          onClose={() => setModal(null)}
          sheetName={modal.sheetName}
          sheet={modal.sheet}
          indicatorLabel={modal.indicatorLabel}
          indicatorIdx={modal.indicatorIdx}
          summary={modal.summary}
        />
      )}
    </>
  )
}
