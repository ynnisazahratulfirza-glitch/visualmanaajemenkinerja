import React, { useState, useCallback, useEffect } from 'react'
import './App.css'

import Header         from './components/Header'
import KpiSection     from './components/KpiSection'
import TabsSection    from './components/TabsSection'
import ChartsSection  from './components/ChartsSection'
import Footer         from './components/Footer'
import LoadingOverlay from './components/LoadingOverlay'
import KwhTable       from './components/KwhTable'

import { parseWorkbook, detectPeriod } from './services/excelParser'
import { db } from './firebase'
import {
  collection, addDoc, getDocs, deleteDoc, doc,
  orderBy, query, setDoc
} from 'firebase/firestore'

const BULAN = [
  'Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember',
]

const VM_COLLECTION = 'visual_management'  // koleksi Firestore untuk data Visual Management

export default function App() {
  const [sheets,        setSheets]        = useState([])
  const [fileName,      setFileName]      = useState('')
  const [loading,       setLoading]       = useState(false)
  const [loadingUrl,    setLoadingUrl]    = useState(false)
  const [saving,        setSaving]        = useState(false)
  const [period,        setPeriod]        = useState('PERIODE — —')
  const [detectedBulan, setDetectedBulan] = useState(null)
  const [detectedTahun, setDetectedTahun] = useState(null)
  const [historyMeta,   setHistoryMeta]   = useState([])
  const [activeId,      setActiveId]      = useState(null)
  const [loadingHistory, setLoadingHistory] = useState(true)

  // ── Load riwayat dari Firestore saat pertama buka ──
  useEffect(() => {
    loadHistoryFromFirestore()
  }, [])

  async function loadHistoryFromFirestore() {
    setLoadingHistory(true)
    try {
      const q = query(collection(db, VM_COLLECTION), orderBy('uploadedAt', 'desc'))
      const snap = await getDocs(q)
      const list = snap.docs.map(d => ({ firestoreId: d.id, ...d.data() }))
      setHistoryMeta(list)

      // Auto-load data terbaru kalau ada
      if (list.length > 0) {
        applyFromFirestore(list[0])
      }
    } catch (err) {
      console.error('Gagal load history VM:', err)
    } finally {
      setLoadingHistory(false)
    }
  }

  function applyFromFirestore(item) {
    if (!item?.sheets) return
    setSheets(item.sheets)
    setFileName(item.fileName || '')
    setDetectedBulan(item.bulan || null)
    setDetectedTahun(item.tahun || null)
    setPeriod(item.period || 'PERIODE — —')
    setActiveId(item.firestoreId)
  }

  // ── Simpan ke Firestore ──
  async function saveToFirestore(fileName, per, bulan, tahun, parsed) {
    setSaving(true)
    try {
      const docData = {
        fileName,
        period:     per,
        bulan:      bulan || '',
        tahun:      tahun || '',
        uploadedAt: Date.now(),
        sheets:     parsed,
      }
      // Pakai bulan+tahun sebagai ID supaya tidak duplikat per periode
      const docId = `${tahun||'x'}-${(bulan||'').toLowerCase().replace(/\s/g,'-') || fileName.slice(0,20)}`
      await setDoc(doc(db, VM_COLLECTION, docId), docData)
      setActiveId(docId)
      await loadHistoryFromFirestore()
    } catch (err) {
      console.error('Gagal simpan VM ke Firestore:', err)
      // Tidak perlu alert — data tetap tampil di memori
    } finally {
      setSaving(false)
    }
  }

  // ── Upload file Excel ──
  const handleFileLoad = useCallback((file) => {
    setLoading(true)
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        const buffer = e.target.result
        const parsed = parseWorkbook(new Uint8Array(buffer))
        const detect = detectPeriod(file.name, parsed)
        const bulan  = detect?.bulan || null
        const tahun  = detect?.tahun || null
        const per    = bulan ? `PERIODE ${bulan.toUpperCase()} ${tahun}` : 'PERIODE — —'

        setSheets(parsed)
        setFileName(file.name)
        setDetectedBulan(bulan)
        setDetectedTahun(tahun)
        setPeriod(per)

        // Simpan ke Firestore
        await saveToFirestore(file.name, per, bulan, tahun, parsed)
      } catch (err) {
        alert('Gagal membaca file Excel:\n' + err.message)
      } finally {
        setLoading(false)
      }
    }
    reader.onerror = () => { alert('Gagal membaca file.'); setLoading(false) }
    reader.readAsArrayBuffer(file)
  }, [])

  // ── Load dari Google Sheets URL ──
  const handleUrlLoad = useCallback((exportUrl, originalUrl) => {
    setLoadingUrl(true)
    fetch(exportUrl)
      .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer() })
      .then(async buffer => {
        const parsed = parseWorkbook(new Uint8Array(buffer))
        const detect = detectPeriod(originalUrl, parsed)
        const bulan  = detect?.bulan || null
        const tahun  = detect?.tahun || null
        const per    = bulan ? `PERIODE ${bulan.toUpperCase()} ${tahun}` : 'PERIODE — —'

        setSheets(parsed)
        setFileName('Google Sheets')
        setDetectedBulan(bulan)
        setDetectedTahun(tahun)
        setPeriod(per)

        await saveToFirestore('Google Sheets', per, bulan, tahun, parsed)
      })
      .catch(err => alert('Gagal dari Google Sheets.\n' + err.message))
      .finally(() => setLoadingUrl(false))
  }, [])

  // ── Hapus data aktif ──
  const handleClear = useCallback(() => {
    setSheets([])
    setFileName('')
    setDetectedBulan(null)
    setDetectedTahun(null)
    setPeriod('PERIODE — —')
    setActiveId(null)
  }, [])

  // ── Hapus satu history dari Firestore ──
  const handleDelete = useCallback(async (firestoreId, e) => {
    e.stopPropagation()
    if (!window.confirm('Hapus data periode ini?')) return
    try {
      await deleteDoc(doc(db, VM_COLLECTION, firestoreId))
      setHistoryMeta(prev => prev.filter(m => m.firestoreId !== firestoreId))
      if (activeId === firestoreId) handleClear()
    } catch (err) {
      alert('Gagal hapus: ' + err.message)
    }
  }, [activeId, handleClear])

  // Sort: terbaru di kiri (sudah diurutkan dari Firestore)
  const sorted = historyMeta

  return (
    <div className="app-wrapper">
      <LoadingOverlay show={loading || loadingUrl || saving} />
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
      <div className="history-bar">
        <div className="history-bar-inner">
          <span className="history-label">📁 Riwayat:</span>
          {loadingHistory && <span style={{ fontSize:11, color:'#6b7280', padding:'2px 8px' }}>⏳ Memuat...</span>}
          {saving && <span style={{ fontSize:11, color:'#2563eb', padding:'2px 8px' }}>☁️ Menyimpan...</span>}
          {!loadingHistory && sorted.length === 0 && (
            <span style={{ fontSize:11, color:'#9ca3af', padding:'2px 8px' }}>Belum ada data — upload file Excel</span>
          )}
          {sorted.map(m => {
            const isActive = m.firestoreId === activeId
            return (
              <button
                key={m.firestoreId}
                className={`history-btn${isActive ? ' active' : ''}`}
                onClick={() => applyFromFirestore(m)}
                title={m.fileName}
              >
                {m.bulan ? `${m.bulan.slice(0,3)} ${m.tahun}` : (m.fileName||'').slice(0,15)}
                <span className="history-del" onClick={(e) => handleDelete(m.firestoreId, e)}>✕</span>
              </button>
            )
          })}
        </div>
      </div>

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
