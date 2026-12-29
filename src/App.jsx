import React, { useState, useCallback } from 'react'
import './App.css'

import Header         from './components/Header'
import KpiSection     from './components/KpiSection'
import TabsSection    from './components/TabsSection'
import ChartsSection  from './components/ChartsSection'
import Footer         from './components/Footer'
import LoadingOverlay from './components/LoadingOverlay'
import KwhTable       from './components/KwhTable'

import { parseWorkbook, detectPeriod } from './services/excelParser'

const BULAN = [
  'Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember',
]

// Simpan parsed data di memori (bukan buffer mentah)
const dataStore = new Map()  // id → parsed sheets

function getHistoryMeta() {
  try { return JSON.parse(localStorage.getItem('pln_history') || '[]') } catch { return [] }
}
function saveHistoryMeta(meta) {
  try { localStorage.setItem('pln_history', JSON.stringify(meta.slice(-24))) } catch {}
}

export default function App() {
  const [sheets,        setSheets]        = useState([])
  const [fileName,      setFileName]      = useState('')
  const [loading,       setLoading]       = useState(false)
  const [loadingUrl,    setLoadingUrl]    = useState(false)
  const [period,        setPeriod]        = useState('PERIODE — —')
  const [detectedBulan, setDetectedBulan] = useState(null)
  const [detectedTahun, setDetectedTahun] = useState(null)
  const [historyMeta,   setHistoryMeta]   = useState(() => getHistoryMeta())
  const [activeId,      setActiveId]      = useState(null)
  const [kwhData,       setKwhData]       = useState(null)

  // ── Aktifkan entry dari history ──
  const applyById = useCallback((id) => {
    const meta = getHistoryMeta().find(m => m.id === id)
    if (!meta) return
    const parsed = dataStore.get(id)
    if (!parsed) {
      alert('Data tidak ada di memori.\nUpload ulang file ' + meta.fileName)
      return
    }
    setSheets(parsed)
    setFileName(meta.fileName)
    setDetectedBulan(meta.bulan)
    setDetectedTahun(meta.tahun)
    setPeriod(meta.period)
    setActiveId(id)
  }, [])

  // ── Simpan parsed data + metadata ──
  const saveEntry = useCallback((id, fileName, per, bulan, tahun, parsed) => {
    dataStore.set(id, parsed)  // simpan langsung parsed data

    const newMeta = { id, fileName, period: per, bulan, tahun }
    setHistoryMeta(prev => {
      const filtered = prev.filter(m => !(m.bulan === bulan && m.tahun === tahun))
      const updated  = [...filtered, newMeta].slice(-24)
      saveHistoryMeta(updated)
      return updated
    })
    setActiveId(id)
  }, [])

  // ── Upload file Excel ──
  const handleFileLoad = useCallback((file) => {
    setLoading(true)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const buffer  = e.target.result  // ArrayBuffer
        const parsed  = parseWorkbook(new Uint8Array(buffer))
        const detect  = detectPeriod(file.name, parsed)
        const bulan   = detect?.bulan || null
        const tahun   = detect?.tahun || null
        const per     = bulan ? `PERIODE ${bulan.toUpperCase()} ${tahun}` : 'PERIODE — —'
        const id      = `${tahun||'x'}-${bulan||file.name}`

        setSheets(parsed)
        setFileName(file.name)
        setDetectedBulan(bulan)
        setDetectedTahun(tahun)
        setPeriod(per)
        saveEntry(id, file.name, per, bulan, tahun, parsed)
      } catch (err) {
        alert('Gagal membaca file Excel:\n' + err.message)
      } finally {
        setLoading(false)
      }
    }
    reader.onerror = () => { alert('Gagal membaca file.'); setLoading(false) }
    reader.readAsArrayBuffer(file)
  }, [saveEntry])

  // ── Load dari Google Sheets URL ──
  const handleUrlLoad = useCallback((exportUrl, originalUrl) => {
    setLoadingUrl(true)
    fetch(exportUrl)
      .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer() })
      .then(buffer => {
        const parsed  = parseWorkbook(new Uint8Array(buffer))
        const detect  = detectPeriod(originalUrl, parsed)
        const bulan   = detect?.bulan || null
        const tahun   = detect?.tahun || null
        const per     = bulan ? `PERIODE ${bulan.toUpperCase()} ${tahun}` : 'PERIODE — —'
        const id      = `${tahun||'x'}-${bulan||'gs'}`

        setSheets(parsed)
        setFileName('Google Sheets')
        setDetectedBulan(bulan)
        setDetectedTahun(tahun)
        setPeriod(per)
        saveEntry(id, 'Google Sheets', per, bulan, tahun, parsed)
      })
      .catch(err => alert('Gagal dari Google Sheets.\nPastikan sudah publish to web.\nError: ' + err.message))
      .finally(() => setLoadingUrl(false))
  }, [saveEntry])

  // ── Hapus data aktif ──
  const handleClear = useCallback(() => {
    setSheets([])
    setFileName('')
    setDetectedBulan(null)
    setDetectedTahun(null)
    setPeriod('PERIODE — —')
    setActiveId(null)
  }, [])

  // ── Hapus satu history ──
  const handleDelete = useCallback((id, e) => {
    e.stopPropagation()
    dataStore.delete(id)
    setHistoryMeta(prev => {
      const updated = prev.filter(m => m.id !== id)
      saveHistoryMeta(updated)
      return updated
    })
    if (activeId === id) handleClear()
  }, [activeId, handleClear])

  // Sort: terbaru di kiri
  const sorted = [...historyMeta].sort((a, b) => {
    const bi = BULAN.map(x => x.toLowerCase())
    return ((b.tahun||0)*100 + bi.indexOf((b.bulan||'').toLowerCase()))
         - ((a.tahun||0)*100 + bi.indexOf((a.bulan||'').toLowerCase()))
  })

  return (
    <div className="app-wrapper">
      <LoadingOverlay show={loading || loadingUrl} />
      <Header
        onFileLoad={handleFileLoad}
        onClear={handleClear}
        onUrlLoad={handleUrlLoad}
        fileName={fileName}
        period={period}
        detectedBulan={detectedBulan}
        detectedTahun={detectedTahun}
        loadingUrl={loadingUrl}
      />

      {/* History Bar */}
      {sorted.length > 0 && (
        <div className="history-bar">
          <div className="history-bar-inner">
            <span className="history-label">📁 Riwayat:</span>
            {sorted.map(m => {
              const hasData = dataStore.has(m.id)
              return (
                <button
                  key={m.id}
                  className={`history-btn${m.id === activeId ? ' active' : ''}${!hasData ? ' no-data' : ''}`}
                  onClick={() => applyById(m.id)}
                  title={hasData ? m.fileName : 'Upload ulang: ' + m.fileName}
                >
                  {m.bulan ? `${m.bulan.slice(0,3)} ${m.tahun}` : m.fileName}
                  {!hasData && <span style={{fontSize:8, opacity:0.6}}> ↑</span>}
                  <span className="history-del" onClick={(e) => handleDelete(m.id, e)}>✕</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="app-body">
        <KpiSection    sheets={sheets} />
        <TabsSection   sheets={sheets} />
        <ChartsSection sheets={sheets} />

        {/* Section KWh Monitoring */}
        <div className="kwh-section">
          <div className="section-header2">⚡ Monitoring Pemakaian KWh Bulanan (2025 vs 2026)</div>
          <div style={{ padding:'10px 12px', background:'#fff' }}>
            <KwhTable />
          </div>
        </div>
      </div>
      <Footer />
    </div>
  )
}
