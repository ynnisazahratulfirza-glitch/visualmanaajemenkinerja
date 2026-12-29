import React from 'react'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-left">
        <img
          src="/images (5).jpg"
          alt="PLN"
          className="footer-logo"
        />
        <div className="footer-tagline">
          <div className="footer-tagline-main">Bersama Kita Wujudkan</div>
          <div className="footer-tagline-sub">Pelayanan Terbaik untuk Pelanggan</div>
        </div>
      </div>

      <div className="footer-center">
        <div className="legend-title">Status Pencapaian (Bulan Berjalan – Lingkaran)</div>
        <div className="legend-row">
          <div className="legend-item">
            <span className="dot dot-green" />
            <span>≥ 100% — Tercapai</span>
          </div>
          <div className="legend-item">
            <span className="dot dot-yellow" />
            <span>90 – 99% — Mendekati</span>
          </div>
          <div className="legend-item">
            <span className="dot dot-red" />
            <span>&lt; 90% — Belum Tercapai</span>
          </div>
        </div>
      </div>

      <div className="footer-right">
        <div className="fokus-title">⭐ Fokus Tindak Lanjut</div>
        <div className="fokus-item">① Percepatan realisasi penambahan daya tersambung pipeline.</div>
        <div className="fokus-item">② Optimalisasi realisasi biaya penyambungan.</div>
        <div className="fokus-item">③ Tingkatkan konversi calon pelanggan menjadi realisasi.</div>
        <div className="fokus-item">④ Monitor realisasi Oktober–Desember untuk mencapai target tahunan.</div>
      </div>

      <div className="footer-logo-right">
        <img
          src="/images (5).jpg"
          alt="PLN"
          className="footer-logo-big"
        />
      </div>
    </footer>
  )
}
