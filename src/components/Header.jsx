import React, { useRef, useState } from 'react'

// Konversi URL Google Sheets biasa → URL export Excel
function toExportUrl(url) {
  url = url.trim()
  // Format: https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/...
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  if (!match) return null
  const id = match[1]
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`
}

export default function Header({ onFileLoad, onClear, onUrlLoad, fileName, period, detectedBulan, detectedTahun, loadingUrl }) {
  const inputRef   = useRef(null)
  const [drag, setDrag]       = useState(false)
  const [showUrl, setShowUrl] = useState(false)
  const [gsUrl, setGsUrl]     = useState('')
  const [urlErr, setUrlErr]   = useState('')

  const now = new Date()
  const bulanList = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']

  const sudahUpload = !!detectedBulan
  const bulanNama   = detectedBulan || null
  const tahun       = detectedTahun || null
  const bulanIdx    = bulanNama ? bulanList.indexOf(bulanNama) : -1
  const hariAkhir   = bulanIdx >= 0 ? new Date(tahun, bulanIdx + 1, 0).getDate() : 30

  function handleChange(e) {
    const file = e.target.files[0]
    if (file) onFileLoad(file)
    e.target.value = ''
  }

  function handleDrop(e) {
    e.preventDefault(); setDrag(false)
    const file = e.dataTransfer.files[0]
    if (file) onFileLoad(file)
  }

  function handleLoadUrl() {
    setUrlErr('')
    const exportUrl = toExportUrl(gsUrl)
    if (!exportUrl) {
      setUrlErr('URL tidak valid. Pastikan link Google Sheets yang benar.')
      return
    }
    onUrlLoad(exportUrl, gsUrl)
    setShowUrl(false)
  }

  return (
    <header className="header">
      <div className="header-inner">

        {/* KIRI */}
        <div className="header-left">
          <div className="header-logo-wrap">
            <img src="/images (5).jpg" alt="PLN" className="header-logo" />
          </div>
          <div className="header-unit">
            <div className="unit-name">UP3 TANJUNGPINANG</div>
            <div className="unit-tagline">Energi untuk Kehidupan yang Lebih Baik</div>
          </div>
        </div>

        {/* TENGAH */}
        <div className="header-center">
          <div className="title-vm">VISUAL MANAGEMENT</div>
          <div className="title-main">Kinerja Niaga dan Pemasaran Pelanggan</div>
          <div className="title-period">{period}</div>
        </div>

        {/* KANAN */}
        <div className="header-right">
          <div className="monitoring-box">
            <div className="monitoring-label">Monitoring</div>
            {sudahUpload ? (
              <>
                <div className="monitoring-month">{bulanNama} {tahun}</div>
                <div className="monitoring-range">(4 s.d. {hariAkhir} {bulanNama} {tahun})</div>
              </>
            ) : (
              <div className="monitoring-empty">
                <div className="monitoring-empty-icon">📂</div>
                <div className="monitoring-empty-text">Hubungkan data<br/>untuk menampilkan periode</div>
              </div>
            )}
            <div className="monitoring-tagline">Listrik Andal<br/>Untuk Tanjung Pinang<br/>dan Kepulauan Riau</div>
          </div>

          <div className="header-upload-wrap">
            {/* Upload Excel */}
            <div
              className={`upload-zone${drag ? ' drag-over' : ''}`}
              onDragOver={e => { e.preventDefault(); setDrag(true) }}
              onDragLeave={() => setDrag(false)}
              onDrop={handleDrop}
            >
              <label className="upload-btn-label">
                📂 Upload Excel
                <input ref={inputRef} type="file" accept=".xlsx,.xls"
                  style={{ display:'none' }} onChange={handleChange} />
              </label>
              {fileName && <div className="upload-filename" title={fileName}>{fileName}</div>}
            </div>

            {/* Google Sheets */}
            <button
              className="gs-btn"
              onClick={() => setShowUrl(v => !v)}
              title="Hubungkan Google Sheets"
            >
              🔗 Google Sheets
            </button>

            {fileName && (
              <button className="clear-btn" onClick={onClear}>✕ Hapus</button>
            )}
          </div>
        </div>

      </div>

      {/* Panel Google Sheets URL */}
      {showUrl && (
        <div className="gs-panel">
          <div className="gs-panel-inner">
            <div className="gs-panel-title">🔗 Hubungkan Google Sheets</div>
            <div className="gs-panel-desc">
              Paste link Google Sheets kamu. Pastikan sudah di-publish:<br/>
              <strong>File → Share → Publish to web → Excel → Copy link</strong>
            </div>
            <div className="gs-input-row">
              <input
                className="gs-input"
                type="text"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={gsUrl}
                onChange={e => { setGsUrl(e.target.value); setUrlErr('') }}
                onKeyDown={e => e.key === 'Enter' && handleLoadUrl()}
              />
              <button className="gs-load-btn" onClick={handleLoadUrl} disabled={loadingUrl}>
                {loadingUrl ? '⏳ Loading...' : '▶ Muat Data'}
              </button>
              <button className="gs-cancel-btn" onClick={() => { setShowUrl(false); setUrlErr('') }}>
                Batal
              </button>
            </div>
            {urlErr && <div className="gs-error">{urlErr}</div>}
            <div className="gs-hint">
              💡 Setelah publish, link terlihat seperti:
              <code> https://docs.google.com/spreadsheets/d/1abc.../edit</code>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
