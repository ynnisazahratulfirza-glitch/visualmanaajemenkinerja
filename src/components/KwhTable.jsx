import React, { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'

// Konversi serial Excel date ke label "Jan-2025"
function serialToLabel(s) {
  if (!s || isNaN(Number(s))) return String(s || '')
  const d = new Date(Math.round((Number(s) - 25569) * 86400 * 1000))
  const bln = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
  return `${bln[d.getUTCMonth()]}-${d.getUTCFullYear()}`
}

function fmt(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = parseFloat(val)
  if (isNaN(n)) return String(val)
  return n.toLocaleString('id-ID', { maximumFractionDigits: 0 })
}

function fmtRp(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = parseFloat(val)
  if (isNaN(n)) return String(val)
  return 'Rp ' + n.toLocaleString('id-ID', { maximumFractionDigits: 0 })
}

function fmtPct(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = parseFloat(val)
  if (isNaN(n)) return '—'
  return (n >= 0 ? '+' : '') + n.toFixed(1) + '%'
}

export default function KwhTable() {
  const [data,       setData]       = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [search,     setSearch]     = useState('')
  const [filterUnit, setFilterUnit] = useState('')
  const [sortCol,    setSortCol]    = useState(null)
  const [sortAsc,    setSortAsc]    = useState(true)
  // monthSel = index 0-based dari cols2026 (0 = Jan-26, 1 = Feb-26, ...)
  const [monthSel,   setMonthSel]   = useState(null)

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setLoading(true)
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const wb   = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' })
        const ws   = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
        const parsed = parseKwhData(rows)
        setData(parsed)
        setMonthSel(parsed ? parsed.maxMonth : 0)
      } catch (err) {
        alert('Gagal membaca file: ' + err.message)
      } finally {
        setLoading(false)
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  function parseKwhData(rows) {
    if (!rows || rows.length < 4) return null

    /*
     * Struktur file "monitoring pelanggan TM.2026":
     *   Row 2 (index 2): header grup
     *     C10 (K)  = "Pemakaian Kwh Bulanan 2025"   → kolom 10–21 = Jan-25..Des-25
     *     C9  (J)  = Des-2024 (kolom sebelum Jan-25, dipakai sbg "bulan sebelumnya" Jan-26)
     *     C22 (W)  = "Pemakaian Kwh Bulanan 2026"   → kolom 22–33 = Jan-26..Des-26
     *     C34 (AI) = "Selisih Kwh Bulan Jan vs Bulan sebelumnya"  (hanya 4 bulan: Jan-Apr)
     *     C38 (AM) = "% Selisih Kwh Bulan Jan Vs Bulan sebelumnya" (hanya 4 bulan: Jan-Apr)
     *     C43 (AR) = "Rupiah Pemakaian"              → kolom 43–54 = Jan-26..Des-26
     *   Row 3 (index 3): serial date per kolom
     *
     * Tampilan per bulan yang dipilih (misal klik "Jan"):
     *   - Pemakaian KWh: Des-25 (bulan sebelumnya) + Jan-26
     *   - Selisih KWh Jan vs Des-25
     *   - % Selisih Jan
     *   - Rupiah Pemakaian Jan-26
     *
     * Klik "Feb":
     *   - Pemakaian KWh: Des-25 + Jan-26 + Feb-26
     *   - Selisih KWh Jan + Feb
     *   - % Selisih Jan + Feb
     *   - Rupiah Pemakaian Jan-26 + Feb-26
     */

    const headerRow = rows[2] || []
    const bulanRow  = rows[3] || []

    // Temukan kolom awal setiap blok
    let startKwh2025 = -1, startKwh2026 = -1, startRupiah = -1

    headerRow.forEach((v, ci) => {
      const c = String(v || '').toLowerCase()
      if (c.includes('pemakaian') && c.includes('2025') && startKwh2025 < 0) startKwh2025 = ci
      if (c.includes('pemakaian') && c.includes('2026') && startKwh2026 < 0) startKwh2026 = ci
      if (c.includes('rupiah') && startRupiah < 0) startRupiah = ci
    })

    // Fallback dari posisi yang sudah diketahui via inspeksi
    if (startKwh2025 < 0) startKwh2025 = 10
    if (startKwh2026 < 0) startKwh2026 = 22
    if (startRupiah  < 0) startRupiah  = 43

    // Kolom Des-2025 = kolom tepat sebelum Jan-26 = startKwh2026 - 1
    const colDes25 = startKwh2026 - 1   // = 21 = kolom V

    // Kolom Jan-Des 2026 (12 kolom)
    const cols2026 = []
    for (let i = 0; i < 12; i++) {
      const ci = startKwh2026 + i
      const lbl = serialToLabel(bulanRow[ci])
      cols2026.push({ ci, label: lbl })
    }

    // Blok Rupiah Pemakaian Jan-Des 2026 (12 kolom)
    const rupiahCols = []
    for (let i = 0; i < 12; i++) rupiahCols.push(startRupiah + i)

    // Kolom info
    const colNo    = 0
    const colIdpel = 1
    const colUnit  = 2
    const colNama  = 3
    const colTarif = 5
    const colDaya  = 6

    // Baca baris data (mulai row index 4)
    const pelanggan = []
    for (let r = 4; r < rows.length; r++) {
      const row = rows[r] || []
      if (row.every(c => c === '' || c === null)) continue
      const nama = String(row[colNama] || '').trim()
      if (!nama) continue

      const des25   = (() => { const v = parseFloat(row[colDes25]); return isNaN(v) ? null : v })()
      const kwh2026 = cols2026.map(c => { const v = parseFloat(row[c.ci]); return isNaN(v) ? null : v })
      const rupiah  = rupiahCols.map(ci => { const v = parseFloat(row[ci]); return isNaN(v) ? null : v })

      // Hitung selisih dan % sendiri: selisih[i] = kwh2026[i] - prev
      // prev untuk i=0 adalah des25, untuk i>0 adalah kwh2026[i-1]
      const selisih = kwh2026.map((v, i) => {
        const prev = i === 0 ? des25 : kwh2026[i - 1]
        return (v !== null && prev !== null) ? v - prev : null
      })
      const pctSel = selisih.map((s, i) => {
        const prev = i === 0 ? des25 : kwh2026[i - 1]
        return (s !== null && prev !== null && prev !== 0) ? (s / prev) * 100 : null
      })

      pelanggan.push({
        no:     row[colNo],
        idpel:  String(row[colIdpel] || ''),
        unit:   String(row[colUnit]  || '').trim(),
        nama,
        tarif:  String(row[colTarif] || ''),
        daya:   parseFloat(row[colDaya]) || 0,
        des25,    // pemakaian Des-2025
        kwh2026,  // [Jan-26, Feb-26, ..., Des-26]
        selisih,  // selisih vs bulan sebelumnya per bulan
        pctSel,   // % selisih per bulan
        rupiah,   // [Jan-26, Feb-26, ..., Des-26]
      })
    }

    if (pelanggan.length === 0) return null

    // Label bulan 2026: ["Jan", "Feb", ...]
    const bulanLabels = cols2026.map(c => c.label.replace('-2026', ''))

    // Bulan terakhir yang ada datanya di kwh2026 atau rupiah
    let maxMonth = 0
    pelanggan.forEach(p => {
      p.kwh2026.forEach((v, i) => { if (v !== null && v !== 0) maxMonth = Math.max(maxMonth, i) })
      p.rupiah.forEach( (v, i) => { if (v !== null && v !== 0) maxMonth = Math.max(maxMonth, i) })
    })
    maxMonth = Math.min(maxMonth, 11)

    return { pelanggan, bulanLabels, maxMonth }
  }

  // Filter + sort
  const unitList = useMemo(() => {
    if (!data) return []
    return [...new Set(data.pelanggan.map(p => p.unit).filter(Boolean))]
  }, [data])

  const upto = monthSel !== null ? monthSel : (data?.maxMonth ?? 0)

  // Hitung total ringkasan
  const filtered = useMemo(() => {
    if (!data) return []
    let list = data.pelanggan.filter(p => {
      const q = search.toLowerCase()
      if (q && !p.nama.toLowerCase().includes(q) && !p.idpel.includes(q)) return false
      if (filterUnit && p.unit !== filterUnit) return false
      return true
    })
    if (sortCol !== null) {
      const getVal = p => {
        if (sortCol === 'total2026') return p.kwh2026.slice(0, upto+1).reduce((a,v)=>a+(v||0), 0)
        if (sortCol === 'totalRp')   return p.rupiah.slice(0, upto+1).reduce((a,v)=>a+(v||0), 0)
        if (sortCol === 'selJan')    return p.selisih[0] || 0
        return 0
      }
      list = [...list].sort((a,b) => sortAsc ? getVal(a)-getVal(b) : getVal(b)-getVal(a))
    }
    return list
  }, [data, search, filterUnit, sortCol, sortAsc, upto])

  function toggleSort(col) {
    if (sortCol === col) setSortAsc(v => !v)
    else { setSortCol(col); setSortAsc(false) }
  }

  if (!data) return (
    <div className="kwh-upload-area">
      <div className="kwh-upload-box">
        <div className="kwh-upload-icon">📊</div>
        <div className="kwh-upload-title">Upload File Monitoring KWh</div>
        <div className="kwh-upload-hint">File Excel monitoring pelanggan TM (pemakaian KWh bulanan + Rupiah pemakaian)</div>
        <label className="kwh-upload-btn">
          📂 Pilih File Excel
          <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleFile} />
        </label>
        {loading && <div className="kwh-loading">⏳ Membaca data...</div>}
      </div>
    </div>
  )

  const { bulanLabels } = data
  // Kolom kWh yang ditampilkan: Des-25 (always) + Jan-26 s.d. bulan terpilih
  // Selisih dan Rupiah: Jan-26 s.d. bulan terpilih
  const activeBulan2026 = bulanLabels.slice(0, upto + 1) // ["Jan", "Feb", ...]

  // Ringkasan total semua pelanggan terfilter
  const totKwh26 = filtered.reduce((a,p)=>a+p.kwh2026.slice(0,upto+1).reduce((s,v)=>s+(v||0),0), 0)
  const totRp    = filtered.reduce((a,p)=>a+p.rupiah.slice(0,upto+1).reduce((s,v)=>s+(v||0),0), 0)
  const totDes25 = filtered.reduce((a,p)=>a+(p.des25||0), 0)
  // Selisih Jan (index 0) summed
  const totSelJan = filtered.reduce((a,p)=>a+(p.selisih[0]||0), 0)

  const monthBtnStyle = active => ({
    padding: '4px 12px',
    borderRadius: 6,
    border: '2px solid ' + (active ? '#b45309' : '#d1d5db'),
    background: active ? '#fde68a' : '#fff',
    color: active ? '#78350f' : '#374151',
    fontWeight: active ? 800 : 600,
    cursor: 'pointer',
    fontSize: '12px',
    transition: 'all .15s',
  })

  // Jumlah kolom kWh di tabel = 1 (Des-25) + jumlah bulan 2026 yang aktif
  const kwhColSpan = 1 + activeBulan2026.length

  return (
    <div className="kwh-wrapper">
      {/* Toolbar */}
      <div className="kwh-toolbar">
        <input
          className="kwh-search"
          placeholder="🔍 Cari nama/ID pelanggan..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="kwh-filter" value={filterUnit} onChange={e => setFilterUnit(e.target.value)}>
          <option value="">Semua Unit</option>
          {unitList.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        <label className="kwh-reload-btn" title="Upload file baru">
          📂 Ganti File
          <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleFile} />
        </label>
        <button
          className="kwh-reload-btn"
          style={{ background:'#fee2e2', color:'#dc2626', border:'1px solid #fca5a5', cursor:'pointer' }}
          title="Hapus data KWh"
          onClick={() => { setData(null); setMonthSel(null); setSearch(''); setFilterUnit(''); setSortCol(null) }}
        >
          🗑 Hapus Data
        </button>
        <div className="kwh-summary">
          <span>Total kWh 2026: <strong>{fmt(totKwh26)}</strong></span>
          <span style={{ color:'#b45309' }}>Total Rp Pemakaian: <strong>{fmtRp(totRp)}</strong></span>
          <span style={{ color:'#6b7280' }}>{filtered.length} pelanggan</span>
        </div>
      </div>

      {/* Tombol pilihan bulan — klik Jan = Des-25 + Jan-26; klik Feb = Des-25 + Jan-26 + Feb-26; dst */}
      <div style={{ display:'flex', alignItems:'center', gap:6, flexWrap:'wrap', margin:'0 0 10px 0', padding:'8px 10px', background:'#fffbeb', borderRadius:8, border:'1px solid #fde68a' }}>
        <span style={{ fontSize:12, fontWeight:800, color:'#78350f', marginRight:4 }}>📅 Tampilkan s.d. Bulan:</span>
        {bulanLabels.map((b, i) => {
          const adaData = i <= data.maxMonth
          return (
            <button
              key={i}
              style={{ ...monthBtnStyle(upto === i), opacity: adaData ? 1 : 0.4 }}
              disabled={!adaData}
              onClick={() => setMonthSel(i)}
              title={adaData
                ? `Tampilkan: Des-25 + ${bulanLabels.slice(0,i+1).join(' + ')}`
                : `Belum ada data bulan ${b}`}
            >
              {b}
            </button>
          )
        })}
        <span style={{ marginLeft:8, fontSize:11, color:'#92400e' }}>
          ← menampilkan: <strong>Des-25</strong> {activeBulan2026.map(b=>`+ ${b}-26`).join(' ')}
        </span>
      </div>

      {/* Tabel */}
      <div className="kwh-table-wrap">
        <table className="kwh-table">
          <thead>
            <tr>
              <th rowSpan={2}>No</th>
              <th rowSpan={2}>Unit</th>
              <th rowSpan={2}>Nama Pelanggan</th>
              <th rowSpan={2}>Tarif</th>
              <th rowSpan={2}>Daya (VA)</th>
              {/* Pemakaian KWh: Des-25 + Jan-26...bulan terpilih */}
              <th colSpan={kwhColSpan} style={{ background:'#1565c0', color:'#fff' }}>
                Pemakaian KWh Bulanan
              </th>
              {/* Selisih KWh (Jan..bulan terpilih) vs bulan sebelumnya */}
              <th colSpan={activeBulan2026.length} style={{ background:'#e65100', color:'#fff' }}>
                Selisih KWh vs Bln Sebelumnya
              </th>
              {/* % Selisih */}
              <th colSpan={activeBulan2026.length} style={{ background:'#6a1b9a', color:'#fff' }}>
                % Selisih
              </th>
              {/* Rupiah Pemakaian */}
              <th colSpan={activeBulan2026.length} style={{ background:'#b45309', color:'#fff' }}>
                Rupiah Pemakaian 2026
              </th>
              {/* Kolom total */}
              <th rowSpan={2} style={{ cursor:'pointer', background:'#2e7d32', color:'#fff', whiteSpace:'nowrap' }} onClick={() => toggleSort('total2026')}>
                Total kWh 2026 {sortCol==='total2026'?(sortAsc?'↑':'↓'):''}
              </th>
              <th rowSpan={2} style={{ cursor:'pointer', background:'#b45309', color:'#fff', whiteSpace:'nowrap' }} onClick={() => toggleSort('totalRp')}>
                Total Rp Pemakaian {sortCol==='totalRp'?(sortAsc?'↑':'↓'):''}
              </th>
            </tr>
            <tr>
              {/* Sub-header baris 2: Des-25 lalu Jan-26...bulan terpilih */}
              <th style={{ background:'#1976d2', color:'#fff', fontSize:'9px', fontWeight:800 }}>Des-25</th>
              {activeBulan2026.map((b,i) => (
                <th key={'kh'+i} style={{ background:'#388e3c', color:'#fff', fontSize:'9px' }}>{b}-26</th>
              ))}
              {/* Selisih */}
              {activeBulan2026.map((b,i) => (
                <th key={'sl'+i} style={{ background:'#f57c00', color:'#fff', fontSize:'9px' }}>{b}</th>
              ))}
              {/* % Selisih */}
              {activeBulan2026.map((b,i) => (
                <th key={'ps'+i} style={{ background:'#7b1fa2', color:'#fff', fontSize:'9px' }}>{b}</th>
              ))}
              {/* Rupiah */}
              {activeBulan2026.map((b,i) => (
                <th key={'rp'+i} style={{ background:'#d97706', color:'#fff', fontSize:'9px' }}>{b}-26</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p, ri) => {
              const totKwh = p.kwh2026.slice(0, upto+1).reduce((a,v)=>a+(v||0),0)
              const totRpP = p.rupiah.slice(0, upto+1).reduce((a,v)=>a+(v||0),0)
              return (
                <tr key={ri}>
                  <td className="kwh-no">{ri + 1}</td>
                  <td className="kwh-unit">{p.unit}</td>
                  <td className="kwh-nama">{p.nama}</td>
                  <td style={{ textAlign:'center', fontSize:'10px' }}>{p.tarif}</td>
                  <td className="kwh-num">{fmt(p.daya)}</td>

                  {/* Des-25 */}
                  <td className="kwh-num kwh-2025" style={{ background:'#dbeafe', fontWeight:700 }}>
                    {fmt(p.des25)}
                  </td>
                  {/* Jan-26 ... bulan terpilih */}
                  {p.kwh2026.slice(0, upto+1).map((v, i) => (
                    <td key={'kh'+i} className="kwh-num kwh-2026">{fmt(v)}</td>
                  ))}

                  {/* Selisih Jan..bulan terpilih — dihitung dari des25 & kwh2026 */}
                  {activeBulan2026.map((_, i) => {
                    const sv = p.selisih[i]
                    return (
                      <td key={'sl'+i} className="kwh-num"
                        style={{ color: sv===null?'#9ca3af':sv>=0?'#16a34a':'#dc2626', fontWeight:700 }}>
                        {sv===null ? '—' : (sv>=0?'+':'')+fmt(sv)}
                      </td>
                    )
                  })}

                  {/* % Selisih */}
                  {activeBulan2026.map((_, i) => {
                    const pv = p.pctSel[i]
                    return (
                      <td key={'ps'+i} className="kwh-num"
                        style={{ color: pv===null?'#9ca3af':pv>=0?'#16a34a':'#dc2626', fontWeight:700, fontSize:'10px' }}>
                        {pv===null ? '—' : fmtPct(pv)}
                      </td>
                    )
                  })}

                  {/* Rupiah Pemakaian */}
                  {p.rupiah.slice(0, upto+1).map((v, i) => (
                    <td key={'rp'+i} className="kwh-num"
                      style={{ background:'#fffbeb', color:'#78350f', fontSize:'10px', whiteSpace:'nowrap' }}>
                      {fmtRp(v)}
                    </td>
                  ))}

                  {/* Total kWh 2026 s.d. bulan terpilih */}
                  <td className="kwh-num kwh-total" style={{ color:'#2e7d32', fontWeight:800 }}>
                    {fmt(totKwh)}
                  </td>
                  {/* Total Rp Pemakaian s.d. bulan terpilih */}
                  <td className="kwh-num kwh-total" style={{ color:'#b45309', background:'#fffbeb', fontWeight:800, whiteSpace:'nowrap' }}>
                    {fmtRp(totRpP)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
