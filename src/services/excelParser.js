import * as XLSX from 'xlsx'

// ============================================================
// Konstanta bulan
// ============================================================
const BULAN_PANJANG = [
  'januari','februari','maret','april','mei','juni',
  'juli','agustus','september','oktober','november','desember'
]
const BULAN_MAP = {
  'jan':'Januari','feb':'Februari','mar':'Maret','apr':'April',
  'mei':'Mei','jun':'Juni','jul':'Juli',
  'agu':'Agustus','aug':'Agustus','sep':'September','okt':'Oktober',
  'oct':'Oktober','nov':'November','des':'Desember','dec':'Desember',
  ...Object.fromEntries(BULAN_PANJANG.map(b => [b, b.charAt(0).toUpperCase() + b.slice(1)]))
}

export const MONTHS_LABEL = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']

// ============================================================
// Deteksi periode dari nama file atau isi Excel
// ============================================================
export function detectPeriod(fileName, sheets) {
  const fromFile = parsePeriodFromText(fileName)
  if (fromFile) return fromFile

  for (const sheet of (sheets || [])) {
    const rows = sheet.rows || []

    // PRIORITAS 1: scan row 2 kolom kumulatif (paling akurat — "Target s.d Agustus")
    for (const cell of (rows[2] || [])) {
      const txt = String(cell || '')
      if (txt.toLowerCase().includes('s.d') || txt.toLowerCase().includes('target s.d') || txt.toLowerCase().includes('realisasi s.d')) {
        const found = parsePeriodFromText(txt)
        if (found) return found
      }
    }

    // PRIORITAS 2: scan row 1 kolom kumulatif (tapi skip kalau ada row 2)
    for (const cell of (rows[1] || [])) {
      const txt = String(cell || '')
      if (txt.toLowerCase().includes('komulatif s.d') || txt.toLowerCase().includes('kumulatif s.d')) {
        const found = parsePeriodFromText(txt)
        if (found) return found
      }
    }

    // PRIORITAS 3: scan semua sel
    for (let r = 0; r < Math.min(rows.length, 10); r++) {
      for (const cell of (rows[r] || [])) {
        const found = parsePeriodFromText(String(cell || ''))
        if (found) return found
      }
    }
  }
  return null
}

function parsePeriodFromText(text) {
  if (!text) return null
  const lower = text.toLowerCase()
  const yearMatch = lower.match(/20[2-3]\d/)
  const tahun = yearMatch ? parseInt(yearMatch[0]) : null
  for (const [key, val] of Object.entries(BULAN_MAP)) {
    if (lower.includes(key)) {
      return { bulan: val, tahun: tahun || new Date().getFullYear() }
    }
  }
  return null
}

// ============================================================
// Helper: parse angka dari berbagai format
// ============================================================
const nv = v => {
  if (v === '' || v === null || v === undefined) return 0
  // Kalau sudah angka langsung
  if (typeof v === 'number') return v
  const s = String(v).replace(/\s/g, '').replace(',', '.')
  // Handle format 1.148,26 (ribuan pakai titik, desimal koma)
  const withDot = s.replace(/\.(?=\d{3})/g, '').replace(',', '.')
  const n = parseFloat(withDot.replace(/[^0-9.\-]/g, ''))
  return isNaN(n) ? 0 : n
}

// ============================================================
// Parse workbook — baca SEMUA sheet, deteksi sheet rekap
// Support format multi-bulan: setiap sheet = satu bulan
// ============================================================
export function parseWorkbook(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array' })

  // Baca semua sheet
  const allSheets = wb.SheetNames.map(name => {
    const ws   = wb.Sheets[name]
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
    return { sheetName: name, rows }
  })

  // Cari SEMUA sheet rekap (bisa lebih dari satu kalau multi-bulan)
  const rekapSheets = allSheets.filter(s => isRekapSheet(s.sheetName, s.rows))

  if (rekapSheets.length > 0) {
    // Kalau ada multiple sheet rekap → format multi-bulan
    if (rekapSheets.length > 1) {
      // Parse setiap sheet rekap sebagai entry terpisah
      return rekapSheets.map(rekapSheet => {
        const indicators = parseIndicatorsFromRekap(rekapSheet.rows)
        const progress   = parseProgressFromRekap(rekapSheet.rows)
        const monthNames = detectMonthNames(rekapSheet.rows)
        const period     = parsePeriodFromSheetName(rekapSheet.sheetName, rekapSheet.rows)
        return {
          sheetName:  rekapSheet.sheetName,
          rows:       rekapSheet.rows,
          summary:    null,
          monthly:    null,
          indicators,
          progress,
          monthNames,
          allSheets,
          period,
          bulan:  period?.bulan  || null,
          tahun:  period?.tahun  || null,
        }
      })
    }

    // Single sheet rekap (format normal)
    const rekapSheet = rekapSheets[0]
    const indicators = parseIndicatorsFromRekap(rekapSheet.rows)
    const progress   = parseProgressFromRekap(rekapSheet.rows)
    const monthNames = detectMonthNames(rekapSheet.rows)

    return [{
      sheetName: rekapSheet.sheetName,
      rows:      rekapSheet.rows,
      summary:   null,
      monthly:   null,
      indicators,
      progress,
      monthNames,
      allSheets,
    }]
  }

  // Format lama: per sheet per ULP
  return allSheets.map(s => ({
    ...s,
    summary:    extractSummaryLegacy(s.rows),
    monthly:    extractMonthlyLegacy(s.rows),
    indicators: null,
    allSheets,
  }))
}

// Deteksi periode dari nama sheet atau isi sheet
function parsePeriodFromSheetName(sheetName, rows) {
  // Coba dari nama sheet dulu
  const fromName = parsePeriodFromText(sheetName)
  if (fromName) return fromName
  // Coba dari baris-baris awal sheet
  for (let r = 0; r < Math.min((rows || []).length, 20); r++) {
    for (const cell of (rows[r] || [])) {
      const found = parsePeriodFromText(String(cell || ''))
      if (found) return found
    }
  }
  return null
}

// ============================================================
// Apakah ini sheet rekap utama?
// ============================================================
function isRekapSheet(sheetName, rows) {
  const sn = sheetName.toLowerCase()
  if (sn.includes('visual') || sn.includes('rekap') || sn.includes('summary')) return true
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const txt = (rows[r] || []).join(' ').toLowerCase()
    if (txt.includes('rekap target') || txt.includes('realisasi bulanan') || txt.includes('progress pencapaian')) return true
  }
  return false
}

// ============================================================
// Deteksi nama bulan dari header baris
// ============================================================
function detectMonthNames(rows) {
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const row = rows[r] || []
    const found = []
    row.forEach(cell => {
      const c = String(cell).trim()
      if (MONTHS_LABEL.some(m => m.toLowerCase() === c.toLowerCase())) found.push(c)
    })
    if (found.length >= 6) return found
  }
  return MONTHS_LABEL
}

// ============================================================
// Parse KPI indicators dari sheet rekap
// Tabel "Progress Pencapaian Target Tahunan 2026" (baris 15+):
//   Col 0=No, 1=Indikator, 2=Polaritas, 3=Satuan, 4=Bobot,
//   5=Target 2026, 6=Realisasi s.d Sep, 7=% (desimal!), 8=GAP
//
// Tabel Rekap Bulanan (baris 3-11):
//   Col 6-17 = Realisasi Jan-Des, Col 18=Target s.d Sep, Col 19=Real s.d Sep
// ============================================================
function parseIndicatorsFromRekap(rows) {
  // === Struktur sheet "Visual UP3" rev ===
  // Row 1: header grup (Target 2026 col5, Target Bulanan col6-17, Realisasi Bulanan col18-29, Kumulatif col30+)
  // Row 2: header bulan (Jan=6..Des=17 untuk target, Jan=18..Des=29 untuk realisasi)
  // Row 3-11: data per indikator
  //   col0=No, col1=Indikator, col2=Polaritas, col3=Satuan, col4=Bobot
  //   col5=Target 2026 (tahunan)
  //   col6-17 = Target bulanan Jan-Des
  //   col18-29 = Realisasi bulanan Jan-Des
  //   col30=Target s.d Sep, col31=Real s.d Sep, col32=% (langsung %), col33=GAP, col34=Status

  const bulanNama = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
  const targetBulCols = [6,7,8,9,10,11,12,13,14,15,16,17]   // Target Jan-Des
  const realBulCols   = [18,19,20,21,22,23,24,25,26,27,28,29] // Realisasi Jan-Des

  // Baca baris data (row 3-11)
  const bulananMap = {}
  for (let r = 3; r < Math.min(rows.length, 15); r++) {
    const row = rows[r] || []
    if (row.every(c => c === '' || c === null)) continue
    const ind = String(row[1] ?? '').trim()
    if (!ind || ind === 'Indikator' || !nv(row[0])) continue

    const realBulanan = realBulCols.map(ci => { const v = nv(row[ci]); return v !== 0 ? v : null })

    // Cari kolom Target s.d, Real s.d, %, GAP, Status dari BARIS 2 (lebih akurat)
    // Baris 2 berisi "Target s.d Agustus", "Realisasi s.d Agustus", "%", "GAP", "Status"
    const hrow2 = rows[2] || []
    const hrow1 = rows[1] || []
    let colTargetSd = 30, colRealSd = 31, colPctBul = 32, colGapBul = 33, colStatusBul = 34

    // Scan baris 2 dulu (prioritas)
    hrow2.forEach((cell, ci) => {
      const c = String(cell || '').toLowerCase().trim()
      if (!c) return
      if (c.includes('target') && (c.includes('s.d') || c.includes('sd') || c.includes('kumulatif'))) colTargetSd = ci
      else if ((c.includes('realisasi') || c.includes('real')) && (c.includes('s.d') || c.includes('sd') || c.includes('kumulatif'))) colRealSd = ci
      else if (c === '%') colPctBul = ci
      else if (c.includes('gap')) colGapBul = ci
      else if (c.includes('status')) colStatusBul = ci
    })
    // Fallback ke baris 1
    hrow1.forEach((cell, ci) => {
      const c = String(cell || '').toLowerCase().trim()
      if (!c) return
      if (c.includes('target') && (c.includes('s.d') || c.includes('kumulatif')) && colTargetSd === 30) colTargetSd = ci
      else if ((c.includes('realisasi') || c.includes('real')) && (c.includes('s.d') || c.includes('kumulatif')) && colRealSd === 31) colRealSd = ci
    })

    let pctBul = nv(row[colPctBul])
    // col32 sudah dalam % LANGSUNG (289.46 bukan 2.89) — tidak perlu ×100
    // Hanya kalau nilainya < 20, kemungkinan masih desimal → ×100
    if (pctBul > 0 && pctBul < 20) pctBul = pctBul * 100

    bulananMap[ind] = {
      bulanan:    realBulanan,
      targetBul:  targetBulCols.map(ci => { const v = nv(row[ci]); return v !== 0 ? v : null }),
      targetSd:   nv(row[colTargetSd]),
      realSd:     nv(row[colRealSd]),
      pct:        pctBul,
      gap:        nv(row[colGapBul]),
      // JANGAN pakai status dari Excel — hitung sendiri agar akurat
      status:     '',
      polaritas:  String(row[2] ?? '').trim(),
    }
  }

  // === Tabel Progress Tahunan (baris 15+) ===
  let tabelRow = -1
  for (let r = 0; r < rows.length; r++) {
    const txt = (rows[r] || []).join(' ').toLowerCase()
    if (txt.includes('progress') && txt.includes('pencapaian')) { tabelRow = r; break }
  }
  if (tabelRow < 0) return []

  const headerRow = tabelRow + 1
  const hrow = rows[headerRow] || []
  // Col: 0=No, 1=Indikator, 2=Polaritas, 3=Satuan, 4=Bobot, 5=Target 2026, 6=Realisasi s.d Sep, 7=%, 8=GAP
  let colInd=1, colSat=3, colTarget=5, colReal=6, colPct=7, colGap=8
  hrow.forEach((cell, ci) => {
    const c = String(cell).toLowerCase().trim()
    if (c.includes('indikator')) colInd = ci
    if (c.includes('satuan'))    colSat = ci
    if (c === 'target 2026' || (c.includes('target') && !c.includes('gap') && !c.includes('1 tahun') && ci < 7)) colTarget = ci
    if ((c.includes('realisasi') || c.includes('real')) && ci > 4 && ci < 8) colReal = ci
    if (c.includes('pencapaian') && c.includes('1 tahun')) colPct = ci
    if (c.includes('gap')) colGap = ci
  })

  const result = []
  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r] || []
    if (row.every(c => c === '' || c === null)) continue
    const no        = nv(row[0])
    const indikator = String(row[colInd] ?? '').trim()
    if (!indikator || indikator === 'Indikator' || !no) continue

    const satuan     = String(row[colSat] ?? '').trim()
    const target2026 = nv(row[colTarget])
    const real2026   = nv(row[colReal])

    // % di tabel progress = desimal (2.09 = 209%)
    let pctTahunan = nv(row[colPct]) * 100
    if (pctTahunan === 0 && target2026 > 0 && real2026 > 0) pctTahunan = (real2026 / target2026) * 100

    const gapTahunan = nv(row[colGap])
    const bulData    = bulananMap[indikator] || {}

    // Gunakan % BULANAN (col 32) untuk KPI card — langsung dari Excel, sudah benar
    // col32: 289.46 = 289%, 99.79 = 99.79%, 84.67 = 84.67%, dll
    // Jika bulData.pct = 0, hitung dari targetSd dan realSd
    let pctDisplay = bulData.pct
    if (!pctDisplay || pctDisplay === 0) {
      const tSd = bulData.targetSd || 0
      const rSd = bulData.realSd   || 0
      pctDisplay = tSd > 0 ? (rSd / tSd) * 100 : pctTahunan
    }

    result.push({
      indikator,
      satuan,
      // Untuk KPI card: tampilkan Target s.d Sep dan Real s.d Sep (bulanan)
      targetSd:      bulData.targetSd  || target2026,
      realSd:        bulData.realSd    || real2026,
      // Cadangan data tahunan
      target2026,
      real2026,
      pct:           pctDisplay,       // % bulanan s.d Sep (untuk KPI card)
      pctTahunan,                      // % terhadap target tahunan (col 7 × 100)
      gap:           bulData.gap       || gapTahunan,  // GAP bulanan
      gapTahunan,                      // GAP tahunan (col 8)
      status:        bulData.status    || '',
      polaritas:     bulData.polaritas || String(rows[3 + result.length]?.[2] ?? '').trim() || 'Positif',
      bulanan:       bulData.bulanan   || [],
      targetBulanan: bulData.targetBul || [],
      monthNames:    bulanNama,
    })
  }

  return result
}

// ============================================================
// Parse tabel progress tahunan dari rekap
// ============================================================
function parseProgressFromRekap(rows) {
  return parseIndicatorsFromRekap(rows).map(d => ({
    indikator:   d.indikator,
    satuan:      d.satuan,
    target2026:  d.target2026,
    real2026:    d.real2026,
    pct:         d.pctTahunan,
    gap:         d.gapTahunan !== undefined ? d.gapTahunan : d.gap,
    polaritas:   d.polaritas || 'Positif',
  }))
}

// ============================================================
// LEGACY: Format lama per ULP per sheet
// ============================================================
export function extractSummaryLegacy(rows) {
  let totalRow = null
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    if (!row || row.every(c => c === '' || c === null)) continue
    const tag = String(row[0] ?? '') + String(row[1] ?? '')
    if (tag.toLowerCase().includes('total') || tag.toLowerCase().includes('up3') || tag.toLowerCase().includes('jumlah')) {
      totalRow = row; break
    }
  }
  if (!totalRow) totalRow = rows.find((r,i) => i > 0 && r && r[4] !== '' && !isNaN(nv(r[4])))
  if (!totalRow) return null

  const targetDes = nv(totalRow[2])
  const targetSep = nv(totalRow[3])
  const real      = nv(totalRow[4])
  let   pct       = nv(totalRow[5])
  if (pct > 0 && pct <= 1) pct *= 100
  if (pct === 0 && targetSep > 0) pct = (real / targetSep) * 100
  const gap = nv(totalRow[6])
  return { targetDes, targetSep, real, pct, gap }
}

export function extractSummary(rows) { return extractSummaryLegacy(rows) }

export function extractULPData(rows) {
  const labels = [], targets = [], reals = [], pcts = []
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    if (!row || row.every(c => c === '' || c === null)) continue
    const ulp = String(row[1] ?? '').trim()
    if (!ulp) continue
    const lc = ulp.toLowerCase()
    if (lc.includes('ulp') || lc.includes('total') || lc.includes('jumlah') || lc.includes('up3')) continue
    const target = nv(row[3]) || nv(row[2])
    const real   = nv(row[4])
    let   pct    = nv(row[5])
    if (pct > 0 && pct <= 1) pct *= 100
    if (pct === 0 && target > 0) pct = (real / target) * 100
    if (target === 0 && real === 0) continue
    labels.push(ulp); targets.push(target); reals.push(real)
    pcts.push(parseFloat(pct.toFixed(2)))
  }
  return { labels, targets, reals, pcts }
}

export function extractMonthlyLegacy(rows) {
  if (!rows || rows.length < 2) return null
  let headerRowIdx = -1
  for (let r = 0; r < Math.min(rows.length, 6); r++) {
    if (rows[r] && rows[r].some(c => MONTHS_LABEL.includes(String(c).trim()))) {
      headerRowIdx = r; break
    }
  }
  let totalRow = null
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    if (!row) continue
    const tag = String(row[0]??'') + String(row[1]??'')
    if (tag.toLowerCase().includes('total') || tag.toLowerCase().includes('up3') || tag.toLowerCase().includes('jumlah')) {
      totalRow = row; break
    }
  }
  if (!totalRow) totalRow = rows.find((r,i) => i>0 && r && r[4]!=='' && !isNaN(nv(r[4])))
  if (!totalRow) return null
  let monthCols = []
  if (headerRowIdx >= 0) {
    rows[headerRowIdx].forEach((cell, idx) => {
      if (MONTHS_LABEL.includes(String(cell).trim())) monthCols.push(idx)
    })
  }
  if (monthCols.length === 0) for (let i = 9; i <= 20 && i < totalRow.length; i++) monthCols.push(i)
  const targetVals = monthCols.map(col => { const v = nv(totalRow[col]); return v || null })
  const lastMonthCol = monthCols[monthCols.length - 1] || 20
  const realStart = lastMonthCol + 2
  const realVals = monthCols.map((_, i) => { const v = nv(totalRow[realStart + i]); return v || null })
  const hasReal = realVals.some(v => v !== null)
  return {
    labels: MONTHS_LABEL.slice(0, monthCols.length),
    targetVals,
    realVals: hasReal ? realVals : Array(monthCols.length).fill(null),
  }
}

export function extractMonthly(rows) { return extractMonthlyLegacy(rows) }

// ============================================================
// Format angka tampilan
// ============================================================
export function fmt(val) {
  if (val === null || val === undefined || val === '') return '—'
  const num = parseFloat(val)
  if (isNaN(num)) return String(val)
  return num.toLocaleString('id-ID', { maximumFractionDigits: 2 })
}
