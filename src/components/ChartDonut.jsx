import React from 'react'
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend
} from 'chart.js'
import { Doughnut } from 'react-chartjs-2'

ChartJS.register(ArcElement, Tooltip, Legend)

export default function ChartDonut({ title, pct, color, label, satuan }) {
  const capped = Math.min(pct, 100)
  const rest   = Math.max(0, 100 - capped)

  const trackColor = '#e9edf2'
  const fillColor  = pct >= 100 ? '#16a34a' : pct >= 90 ? '#b45309' : '#b91c1c'

  const data = {
    datasets: [
      {
        data: [capped, rest],
        backgroundColor: [fillColor, trackColor],
        borderWidth: 0,
        hoverOffset: 0,
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: { enabled: false },
    },
    animation: {
      animateRotate: true,
      duration: 900,
    },
  }

  return (
    <div className="donut-card">
      <div className="donut-title">{title}</div>
      <div className="donut-wrap">
        <Doughnut data={data} options={options} />
        <div className="donut-center">
          <div className="donut-pct" style={{ color: fillColor }}>
            {pct.toFixed(1)}%
          </div>
          <div className="donut-sat">{satuan}</div>
        </div>
      </div>
      <div className="donut-label" style={{ color: fillColor }}>
        {pct >= 100 ? 'Tercapai' : pct >= 90 ? 'Mendekati' : 'Belum Tercapai'}
      </div>
      <div className="donut-sub">{label}</div>
    </div>
  )
}
