// Konfigurasi warna & ikon per indikator (dicocokkan dengan nama indikator di Excel)
export const INDICATOR_CONFIG = [
  { key: 'penjualan',        label: 'Penjualan Tenaga Listrik',             satuan: 'GWh',        color: '#003087', icon: '⚡' },
  { key: 'penambahan pelanggan', label: 'Penambahan Pelanggan',             satuan: 'Pelanggan',  color: '#0052cc', icon: '👥' },
  { key: 'penambahan daya',  label: 'Penambahan Daya Tersambung',           satuan: 'MVA',        color: '#0ea5e9', icon: '🔌' },
  { key: 'biaya penyambungan', label: 'Penambahan Biaya Penyambungan',      satuan: 'Rp Miliar',  color: '#7c3aed', icon: '💰' },
  { key: 'saldo rata',       label: 'Pencapaian Saldo Rata-rata Akhir Bulan', satuan: 'Rp Juta', color: '#dc2626', icon: '📊' },
  { key: 'jumlah transaksi pln mobile', label: 'Jumlah Transaksi PLN Mobile', satuan: 'Kal Transaksi', color: '#059669', icon: '📱' },
  { key: 'rupiah transaksi', label: 'Rupiah Transaksi PLN Mobile',          satuan: 'Rp Miliar',  color: '#d97706', icon: '💳' },
  { key: 'pelunasan',        label: 'Pencapaian Pelunasan PRR, Ex-PRR, dan Piutang Prabayar', satuan: 'Rp Juta', color: '#16a34a', icon: '✅' },
  { key: 'usulan',           label: 'Usulan Penghapusan PRR',               satuan: 'Rekening',   color: '#b45309', icon: '📋' },
]

// Cari config berdasarkan nama indikator (fuzzy match)
export function getIndicatorConfig(namaIndikator, index) {
  const lower = String(namaIndikator).toLowerCase()
  for (const cfg of INDICATOR_CONFIG) {
    if (lower.includes(cfg.key)) return cfg
  }
  // Fallback berdasarkan urutan
  const fallbackColors = ['#003087','#0052cc','#0ea5e9','#7c3aed','#dc2626','#059669','#d97706','#16a34a','#b45309']
  const fallbackIcons  = ['⚡','👥','🔌','💰','📊','📱','💳','✅','📋']
  return {
    label: namaIndikator,
    satuan: '',
    color: fallbackColors[(index || 0) % fallbackColors.length],
    icon:  fallbackIcons[(index || 0) % fallbackIcons.length],
  }
}

// Legacy — untuk format lama per ULP
export const SHEET_CONFIG = {
  '3. VA':         { label: 'Penjualan Tenaga Listrik',   satuan: 'GWh',         color: '#003087', hasMonthly: true  },
  '4. BP':         { label: 'Daya Tersambung Pelanggan',  satuan: 'MVA',         color: '#0052cc', hasMonthly: true  },
  '5. Tunggakan':  { label: 'Tunggakan Pelanggan',        satuan: 'Rp Miliar',   color: '#b91c1c', hasMonthly: true  },
  '6. PLN Mobile': { label: 'Transaksi PLN Mobile',       satuan: 'Transaksi',   color: '#6d28d9', hasMonthly: true  },
  '7. Lunas PRR':  { label: 'Pelunasan PRR',              satuan: '%',           color: '#15803d', hasMonthly: true  },
  '8. Usulan PRR': { label: 'Usulan Penghapusan PRR',     satuan: 'Rekening',    color: '#b45309', hasMonthly: false },
}

export const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']

export function getStatusClass(pct) {
  if (pct >= 100) return 'tercapai'
  if (pct >= 90)  return 'mendekati'
  return 'belum'
}

export function getStatusLabel(pct) {
  if (pct >= 100) return 'Tercapai'
  if (pct >= 90)  return 'Mendekati'
  return 'Belum Tercapai'
}
