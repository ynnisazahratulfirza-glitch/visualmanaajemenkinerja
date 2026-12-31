import React, { useState, useMemo, useEffect } from 'react'
import * as XLSX from 'xlsx'
import { db } from '../firebase'
import {
  collection, addDoc, getDocs, deleteDoc, doc, orderBy, query
} from 'firebase/firestore'

// ─── Helpers ────────────────────────────────────────────────────────────────
function serialToLabel(s) {
  if (!s || isNaN(Number(s))) return String(s || '')
  const d = new Date(Math.round((Number(s) - 25569) * 86400 * 1000))
  const bln = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
  return `${bln[d.getUTCMonth()]}-${d.getUTCFullYear()}`
}
function fmt(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = parseFloat(val); if (isNaN(n)) return String(val)
  return n.toLocaleString('id-ID', { maximumFractionDigits: 0 })
}
function fmtRp(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = parseFloat(val); if (isNaN(n)) return String(val)
  return 'Rp ' + n.toLocaleString('id-ID', { maximumFractionDigits: 0 })
}
function fmtPct(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = parseFloat(val); if (isNaN(n)) return '—'
  return (n >= 0 ? '+' : '') + n.toFixed(1) + '%'
}

// ─── Parse Excel ─────────────────────────────────────────────────────────────
function parseKwhData(rows) {
  if (!rows || rows.length < 4) return null
  const headerRow = rows[2] || []
  const bulanRow  = rows[3] || []

  let startKwh2025 = -1, startKwh2026 = -1, startRupiah = -1
  headerRow.forEach((v, ci) => {
    const c = String(v || '').toLowerCase()
    if (c.includes('pemakaian') && c.includes('2025') && startKwh2025 < 0) startKwh2025 = ci
    if (c.includes('pemakaian') && c.includes('2026') && startKwh2026 < 0) startKwh2026 = ci
    if (c.includes('rupiah') && startRupiah < 0) startRupiah = ci
  })
  if (startKwh2025 < 0) startKwh2025 = 10
  if (startKwh2026 < 0) startKwh2026 = 22
  if (startRupiah  < 0) startRupiah  = 43

  const colDes25 = startKwh2026 - 1
  const cols2026 = []
  for (let i = 0; i < 12; i++) {
    const ci = startKwh2026 + i
    cols2026.push({ ci, label: serialToLabel(bulanRow[ci]) })
  }
  const rupiahCols = Array.from({ length: 12 }, (_, i) => startRupiah + i)

  const colNo=0, colIdpel=1, colUnit=2, colNama=3, colTarif=5, colDaya=6
  const pelanggan = []

  for (let r = 4; r < rows.length; r++) {
    const row = rows[r] || []
    if (row.every(c => c === '' || c === null)) continue
    const nama = String(row[colNama] || '').trim()
    if (!nama) continue

    const des25   = (() => { const v = parseFloat(row[colDes25]); return isNaN(v) ? null : v })()
    const kwh2026 = cols2026.map(c => { const v = parseFloat(row[c.ci]); return isNaN(v) ? null : v })
    const rupiah  = rupiahCols.map(ci => { const v = parseFloat(row[ci]); return isNaN(v) ? null : v })

    const selisih = kwh2026.map((v, i) => {
      const prev = i === 0 ? des25 : kwh2026[i - 1]
      return (v !== null && prev !== null) ? v - prev : null
    })
    const pctSel = selisih.map((s, i) => {
      const prev = i === 0 ? des25 : kwh2026[i - 1]
      return (s !== null && prev !== null && prev !== 0) ? (s / prev) * 100 : null
    })

    pelanggan.push({
      no: row[colNo], idpel: String(row[colIdpel]||''),
      unit: String(row[colUnit]||'').trim(), nama,
      tarif: String(row[colTarif]||''), daya: parseFloat(row[colDaya])||0,
      des25, kwh2026, selisih, pctSel, rupiah,
    })
  }
  if (!pelanggan.length) return null

  const bulanLabels = cols2026.map(c => c.label.replace('-2026',''))
  let maxMonth = 0
  pelanggan.forEach(p => {
    p.kwh2026.forEach((v,i) => { if (v!==null && v!==0) maxMonth = Math.max(maxMonth,i) })
    p.rupiah.forEach( (v,i) => { if (v!==null && v!==0) maxMonth = Math.max(maxMonth,i) })
  })
  return { pelanggan, bulanLabels, maxMonth: Math.min(maxMonth,11) }
}

// ─── Komponen utama ───────────────────────────────────────────────────────────
const KWH_COLLECTION = 'kwh_monitoring'

export default function KwhTable() {
  const [data,       setData]       = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [saving,     setSaving]     = useState(false)
  const [search,     setSearch]     = useState('')
  const [filterUnit, setFilterUnit] = useState('')
  const [sortCol,    setSortCol]    = useState(null)
  const [sortAsc,    setSortAsc]    = useState(true)
  const [monthSel,   setMonthSel]   = useState(null)
  const [activeId,   setActiveId]   = useState(null)
  const [history,    setHistory]    = useState([])   // [{id, fileName, uploadedAt, maxMonth, bulanLabels}]
  const [loadingHistory, setLoadingHistory] = useState(true)

  // Load riwayat dari Firestore saat pertama buka
  useEffect(() => {
    loadHistory()
  }, [])

  async function loadHistory() {
    setLoadingHistory(true)
    try {
      const q = query(collection(db, KWH_COLLECTION), orderBy('uploadedAt', 'desc'))
      const snap = await getDocs(q)
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      setHistory(list)
    } catch (err) {
      console.error('Gagal load history KWh:', err)
    } finally {
      setLoadingHistory(false)
    }
  }

  // Upload file → parse → simpan ke Firestore
  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setLoading(true)
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const wb   = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' })
        const ws   = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
        const parsed = parseKwhData(rows)
        if (!parsed) { alert('Format file tidak dikenali.'); setLoading(false); return }

        setData(parsed)
        setMonthSel(parsed.maxMonth)
        setActiveId(null)

        // Simpan ke Firestore
        setSaving(true)
        try {
          const docData = {
            fileName:    file.name,
            uploadedAt:  Date.now(),
            bulanLabels: parsed.bulanLabels,
            maxMonth:    parsed.maxMonth,
            pelanggan:   parsed.pelanggan,
          }
          const ref = await addDoc(collection(db, KWH_COLLECTION), docData)
          setActiveId(ref.id)
          // Reload history
          await loadHistory()
        } catch (err) {
          console.error('Gagal simpan ke Firestore:', err)
          alert('Data berhasil dibaca tapi gagal disimpan ke cloud:\n' + err.message)
        } finally {
          setSaving(false)
        }
      } catch (err) {
        alert('Gagal membaca file: ' + err.message)
      } finally {
        setLoading(false)
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  // Load data dari riwayat Firestore
  function handleLoadHistory(item) {
    const parsed = {
      pelanggan:   item.pelanggan,
      bulanLabels: item.bulanLabels,
      maxMonth:    item.maxMonth,
    }
    setData(parsed)
    setMonthSel(item.maxMonth)
    setActiveId(item.id)
    setSearch(''); setFilterUnit(''); setSortCol(null)
  }

  // Hapus satu riwayat dari Firestore
  async function handleDeleteHistory(id, e) {
    e.stopPropagation()
    if (!window.confirm('Hapus data ini dari riwayat?')) return
    try {
      await deleteDoc(doc(db, KWH_COLLECTION, id))
      setHistory(prev => prev.filter(h => h.id !== id))
      if (activeId === id) { setData(null); setActiveId(null) }
    } catch (err) {
      alert('Gagal hapus: ' + err.message)
    }
  }

  // Filter + sort
  const unitList = useMemo(() => {
    if (!data) return []
    return [...new Set(data.pelanggan.map(p => p.unit).filter(Boolean))]
  }, [data])

  const upto = monthSel !== null ? monthSel : (data?.maxMonth ?? 0)

  const filtered = useMemo(() => {
    if (!data) return []
    let list = data.pelanggan.filter(p => {
      const q = search.toLowerCase()
      if (q && !p.nama.toLowerCase().includes(q) && !p.idpel.includes(q)) return false
      if (filterUnit && p.unit !== filterUnit) return false
      return true
    })
    if (sortCol) {
      const getVal = p => {
        if (sortCol === 'total2026') return p.kwh2026.slice(0,upto+1).reduce((a,v)=>a+(v||0),0)
        if (sortCol === 'totalRp')   return p.rupiah.slice(0,upto+1).reduce((a,v)=>a+(v||0),0)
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

  const monthBtnStyle = active => ({
    padding:'4px 12px', borderRadius:6,
    border:'2px solid '+(active?'#b45309':'#d1d5db'),
    background: active?'#fde68a':'#fff',
    color: active?'#78350f':'#374151',
    fontWeight: active?800:600, cursor:'pointer', fontSize:'12px',
  })

  // ── Riwayat bar ──
  const HistoryBar = () => (
    <div style={{ display:'flex', alignItems:'center', gap:6, flexWrap:'wrap', margin:'0 0 10px 0', padding:'8px 10px', background:'#f0fdf4', borderRadius:8, border:'1px solid #bbf7d0' }}>
      <span style={{ fontSize:12, fontWeight:800, color:'#166534' }}>📁 Riwayat KWh:</span>
      {loadingHistory && <span style={{ fontSize:11, color:'#6b7280' }}>⏳ Memuat...</span>}
      {!loadingHistory && history.length === 0 && (
        <span style={{ fontSize:11, color:'#6b7280' }}>Belum ada data tersimpan</span>
      )}
      {history.map(h => {
        const tgl = new Date(h.uploadedAt).toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'2-digit' })
        const isActive = h.id === activeId
        return (
          <button key={h.id}
            onClick={() => handleLoadHistory(h)}
            style={{
              padding:'3px 10px', borderRadius:6, fontSize:11, cursor:'pointer',
              border:'2px solid '+(isActive?'#16a34a':'#d1d5db'),
              background: isActive?'#dcfce7':'#fff',
              color: isActive?'#15803d':'#374151',
              fontWeight: isActive?800:500,
              display:'flex', alignItems:'center', gap:4,
            }}
            title={`${h.fileName} — diupload ${tgl}`}
          >
            ⚡ {h.fileName.length > 20 ? h.fileName.slice(0,20)+'…' : h.fileName}
            <span style={{ fontSize:9, color:'#9ca3af' }}>{tgl}</span>
            <span
              onClick={(e) => handleDeleteHistory(h.id, e)}
              style={{ marginLeft:4, color:'#dc2626', fontWeight:900, fontSize:12, lineHeight:1 }}
              title="Hapus dari riwayat"
            >✕</span>
          </button>
        )
      })}
    </div>
  )

  // ── Upload area (belum ada data) ──
  if (!data) return (
    <div>
      <HistoryBar />
      <div className="kwh-upload-area">
        <div className="kwh-upload-box">
          <div className="kwh-upload-icon">📊</div>
          <div className="kwh-upload-title">Upload File Monitoring KWh</div>
          <div className="kwh-upload-hint">File Excel monitoring pelanggan TM — data otomatis tersimpan ke cloud</div>
          <label className="kwh-upload-btn">
            {loading ? '⏳ Membaca...' : saving ? '☁️ Menyimpan...' : '📂 Pilih File Excel'}
            <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleFile} disabled={loading||saving} />
          </label>
        </div>
      </div>
    </div>
  )

  const { bulanLabels } = data
  const activeBulan2026 = bulanLabels.slice(0, upto + 1)
  const kwhColSpan = 1 + activeBulan2026.length

  const totKwh26 = filtered.reduce((a,p)=>a+p.kwh2026.slice(0,upto+1).reduce((s,v)=>s+(v||0),0), 0)
  const totRp    = filtered.reduce((a,p)=>a+p.rupiah.slice(0,upto+1).reduce((s,v)=>s+(v||0),0), 0)

  return (
    <div className="kwh-wrapper">
      {/* Riwayat */}
      <HistoryBar />

      {/* Toolbar */}
      <div className="kwh-toolbar">
        <input className="kwh-search" placeholder="🔍 Cari nama/ID pelanggan..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="kwh-filter" value={filterUnit} onChange={e => setFilterUnit(e.target.value)}>
          <option value="">Semua Unit</option>
          {unitList.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        <label className="kwh-reload-btn" title="Upload file baru">
          📂 Upload Baru
          <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleFile} />
        </label>
        <button className="kwh-reload-btn"
          style={{ background:'#fee2e2', color:'#dc2626', border:'1px solid #fca5a5', cursor:'pointer' }}
          onClick={() => { setData(null); setMonthSel(null); setSearch(''); setFilterUnit(''); setSortCol(null); setActiveId(null) }}>
          🗑 Hapus Tampilan
        </button>
        <div className="kwh-summary">
          <span>Total kWh 2026: <strong>{fmt(totKwh26)}</strong></span>
          <span style={{ color:'#b45309' }}>Total Rp: <strong>{fmtRp(totRp)}</strong></span>
          <span style={{ color:'#6b7280' }}>{filtered.length} pelanggan</span>
          {saving && <span style={{ color:'#2563eb' }}>☁️ Menyimpan...</span>}
        </div>
      </div>

      {/* Pilihan bulan */}
      <div style={{ display:'flex', alignItems:'center', gap:6, flexWrap:'wrap', margin:'0 0 10px 0', padding:'8px 10px', background:'#fffbeb', borderRadius:8, border:'1px solid #fde68a' }}>
        <span style={{ fontSize:12, fontWeight:800, color:'#78350f' }}>📅 Tampilkan s.d. Bulan:</span>
        {bulanLabels.map((b, i) => {
          const adaData = i <= data.maxMonth
          return (
            <button key={i}
              style={{ ...monthBtnStyle(upto===i), opacity: adaData?1:0.4 }}
              disabled={!adaData}
              onClick={() => setMonthSel(i)}>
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
              <th colSpan={kwhColSpan} style={{ background:'#1565c0', color:'#fff' }}>Pemakaian KWh Bulanan</th>
              <th colSpan={activeBulan2026.length} style={{ background:'#e65100', color:'#fff' }}>Selisih KWh vs Bln Sebelumnya</th>
              <th colSpan={activeBulan2026.length} style={{ background:'#6a1b9a', color:'#fff' }}>% Selisih</th>
              <th colSpan={activeBulan2026.length} style={{ background:'#b45309', color:'#fff' }}>Rupiah Pemakaian 2026</th>
              <th rowSpan={2} style={{ cursor:'pointer', background:'#2e7d32', color:'#fff', whiteSpace:'nowrap' }} onClick={() => toggleSort('total2026')}>
                Total kWh 2026 {sortCol==='total2026'?(sortAsc?'↑':'↓'):''}
              </th>
              <th rowSpan={2} style={{ cursor:'pointer', background:'#b45309', color:'#fff', whiteSpace:'nowrap' }} onClick={() => toggleSort('totalRp')}>
                Total Rp {sortCol==='totalRp'?(sortAsc?'↑':'↓'):''}
              </th>
            </tr>
            <tr>
              <th style={{ background:'#1976d2', color:'#fff', fontSize:'9px', fontWeight:800 }}>Des-25</th>
              {activeBulan2026.map((b,i) => <th key={'kh'+i} style={{ background:'#388e3c', color:'#fff', fontSize:'9px' }}>{b}-26</th>)}
              {activeBulan2026.map((b,i) => <th key={'sl'+i} style={{ background:'#f57c00', color:'#fff', fontSize:'9px' }}>{b}</th>)}
              {activeBulan2026.map((b,i) => <th key={'ps'+i} style={{ background:'#7b1fa2', color:'#fff', fontSize:'9px' }}>{b}</th>)}
              {activeBulan2026.map((b,i) => <th key={'rp'+i} style={{ background:'#d97706', color:'#fff', fontSize:'9px' }}>{b}-26</th>)}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p, ri) => {
              const totKwh = p.kwh2026.slice(0,upto+1).reduce((a,v)=>a+(v||0),0)
              const totRpP = p.rupiah.slice(0,upto+1).reduce((a,v)=>a+(v||0),0)
              return (
                <tr key={ri}>
                  <td className="kwh-no">{ri+1}</td>
                  <td className="kwh-unit">{p.unit}</td>
                  <td className="kwh-nama">{p.nama}</td>
                  <td style={{ textAlign:'center', fontSize:'10px' }}>{p.tarif}</td>
                  <td className="kwh-num">{fmt(p.daya)}</td>
                  <td className="kwh-num kwh-2025" style={{ background:'#dbeafe', fontWeight:700 }}>{fmt(p.des25)}</td>
                  {p.kwh2026.slice(0,upto+1).map((v,i) => <td key={'kh'+i} className="kwh-num kwh-2026">{fmt(v)}</td>)}
                  {activeBulan2026.map((_,i) => {
                    const sv = p.selisih[i]
                    return <td key={'sl'+i} className="kwh-num" style={{ color:sv===null?'#9ca3af':sv>=0?'#16a34a':'#dc2626', fontWeight:700 }}>
                      {sv===null?'—':(sv>=0?'+':'')+fmt(sv)}
                    </td>
                  })}
                  {activeBulan2026.map((_,i) => {
                    const pv = p.pctSel[i]
                    return <td key={'ps'+i} className="kwh-num" style={{ color:pv===null?'#9ca3af':pv>=0?'#16a34a':'#dc2626', fontWeight:700, fontSize:'10px' }}>
                      {pv===null?'—':fmtPct(pv)}
                    </td>
                  })}
                  {p.rupiah.slice(0,upto+1).map((v,i) => <td key={'rp'+i} className="kwh-num" style={{ background:'#fffbeb', color:'#78350f', fontSize:'10px', whiteSpace:'nowrap' }}>{fmtRp(v)}</td>)}
                  <td className="kwh-num kwh-total" style={{ color:'#2e7d32', fontWeight:800 }}>{fmt(totKwh)}</td>
                  <td className="kwh-num kwh-total" style={{ color:'#b45309', background:'#fffbeb', fontWeight:800, whiteSpace:'nowrap' }}>{fmtRp(totRpP)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
