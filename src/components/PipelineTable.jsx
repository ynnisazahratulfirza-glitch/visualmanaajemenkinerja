import React, { useState } from 'react'

// Konversi serial Excel date ke string bulan-tahun
function excelDateToStr(serial) {
  if (!serial || isNaN(serial)) return String(serial || '—')
  // Excel serial: 1 = 1 Jan 1900
  const date = new Date(Math.round((serial - 25569) * 86400 * 1000))
  const bulan = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
  return `${bulan[date.getUTCMonth()]}-${String(date.getUTCFullYear()).slice(2)}`
}

function formatDaya(va) {
  if (!va || isNaN(va)) return String(va || '—')
  const num = parseFloat(va)
  if (num >= 1000000) return (num / 1000000).toFixed(2) + ' MVA'
  if (num >= 1000)    return (num / 1000).toFixed(0) + ' kVA'
  return num + ' VA'
}

const STATUS_COLOR = {
  'potensi':    { bg: '#fef9c3', color: '#92400e', label: 'Potensi' },
  'daftung':    { bg: '#dbeafe', color: '#1e40af', label: 'Daftung' },
  'proses':     { bg: '#dcfce7', color: '#15803d', label: 'Proses' },
}

function statusBadge(status) {
  const key = Object.keys(STATUS_COLOR).find(k => String(status).toLowerCase().includes(k))
  const s = STATUS_COLOR[key] || { bg: '#f3f4f6', color: '#374151' }
  return (
    <span style={{
      background: s.bg, color: s.color,
      fontSize: '9px', fontWeight: 700,
      padding: '2px 7px', borderRadius: 3,
      whiteSpace: 'nowrap'
    }}>
      {status}
    </span>
  )
}

export default function PipelineTable({ allSheets }) {
  const [filterUlp, setFilterUlp] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  // Cari sheet Calon Pelanggan
  const sheet = allSheets?.find(s =>
    s.sheetName.toLowerCase().includes('calon') ||
    s.sheetName.toLowerCase().includes('pipeline')
  )

  if (!sheet) return (
    <div className="empty-box">Sheet "Calon Pelanggan" tidak ditemukan.</div>
  )

  const rows = sheet.rows || []
  // Cari baris header (ada kata "nama pelanggan")
  let headerIdx = -1
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const txt = (rows[r] || []).join(' ').toLowerCase()
    if (txt.includes('nama pelanggan') || txt.includes('jenis usaha')) { headerIdx = r; break }
  }
  if (headerIdx < 0) return <div className="empty-box">Format sheet tidak dikenali.</div>

  const dataRows = rows.slice(headerIdx + 1).filter(r =>
    r && r.some(c => c !== '' && c !== null)
  )

  // Ambil daftar ULP unik untuk filter
  const ulpList = [...new Set(dataRows.map(r => String(r[3] || '').trim()).filter(Boolean))]
  const statusList = [...new Set(dataRows.map(r => String(r[6] || '').trim()).filter(Boolean))]

  const filtered = dataRows.filter(r => {
    const ulp    = String(r[3] || '').trim()
    const status = String(r[6] || '').trim()
    if (filterUlp    && ulp    !== filterUlp)    return false
    if (filterStatus && status !== filterStatus) return false
    return true
  })

  // Hitung total daya
  const totalDaya = filtered.reduce((sum, r) => sum + (parseFloat(r[5]) || 0), 0)

  return (
    <div>
      {/* Filter bar */}
      <div style={{ display:'flex', gap:10, padding:'8px 0', flexWrap:'wrap', alignItems:'center', marginBottom:6 }}>
        <span style={{ fontSize:11, fontWeight:700, color:'#003087' }}>Filter:</span>
        <select
          value={filterUlp}
          onChange={e => setFilterUlp(e.target.value)}
          style={{ fontSize:10, padding:'3px 8px', borderRadius:4, border:'1px solid #c8d4e8', cursor:'pointer' }}
        >
          <option value="">Semua ULP</option>
          {ulpList.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          style={{ fontSize:10, padding:'3px 8px', borderRadius:4, border:'1px solid #c8d4e8', cursor:'pointer' }}
        >
          <option value="">Semua Status</option>
          {statusList.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <span style={{ fontSize:10, color:'#6b7280', marginLeft:'auto' }}>
          {filtered.length} calon pelanggan &nbsp;|&nbsp;
          Total Daya: <strong style={{ color:'#003087' }}>{(totalDaya/1000000).toFixed(2)} MVA</strong>
        </span>
      </div>

      {/* Tabel */}
      <div style={{ overflowX:'auto' }}>
        <table className="prog-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Pelanggan</th>
              <th>Jenis Usaha</th>
              <th>ULP</th>
              <th>PB/TD</th>
              <th>Kebutuhan Daya</th>
              <th>Status Permohonan</th>
              <th>Status Penyelesaian</th>
              <th>Rencana Realisasi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row, i) => (
              <tr key={i}>
                <td className="prog-no">{row[0] || i+1}</td>
                <td style={{ fontWeight:600, fontSize:11 }}>{String(row[1]||'').trim()}</td>
                <td style={{ fontSize:10, color:'#374151' }}>{String(row[2]||'').trim()}</td>
                <td style={{ fontSize:10, fontWeight:600, color:'#003087' }}>{String(row[3]||'').trim()}</td>
                <td style={{ textAlign:'center', fontSize:10 }}>
                  <span style={{
                    background: row[4]==='TD' ? '#fee2e2' : '#e0f2fe',
                    color: row[4]==='TD' ? '#991b1b' : '#075985',
                    padding:'1px 7px', borderRadius:3, fontSize:10, fontWeight:700
                  }}>{row[4]}</span>
                </td>
                <td style={{ textAlign:'right', fontWeight:700, fontSize:11, color:'#003087' }}>
                  {formatDaya(row[5])}
                </td>
                <td>{statusBadge(String(row[6]||'').trim())}</td>
                <td style={{ fontSize:10, color:'#374151' }}>{String(row[7]||'').trim()}</td>
                <td style={{ textAlign:'center', fontWeight:700, fontSize:11, color:'#d97706' }}>
                  {typeof row[8] === 'number' ? excelDateToStr(row[8]) : String(row[8]||'—').trim()}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ background:'#f0f4ff' }}>
              <td colSpan={5} style={{ fontWeight:800, textAlign:'right', fontSize:11, padding:'6px 8px' }}>
                Total Kebutuhan Daya:
              </td>
              <td style={{ fontWeight:800, fontSize:11, textAlign:'right', color:'#003087', padding:'6px 8px' }}>
                {(totalDaya/1000000).toFixed(2)} MVA
              </td>
              <td colSpan={3}></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
