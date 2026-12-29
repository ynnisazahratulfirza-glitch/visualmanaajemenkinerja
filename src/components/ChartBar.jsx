import React from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale,
  BarElement, LineElement, PointElement,
  Tooltip, Legend
} from 'chart.js'
import { Bar } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend)

export default function ChartBar({ title, labels, targets, reals, pcts, color, isNegatif }) {
  const bgColors = pcts.map(p =>
    p === 0 || p === undefined ? 'rgba(0,0,0,0)' :
    p >= 100 ? '#16a34a' :
    p >= 90  ? '#d97706' :
               '#dc2626'
  )

  // Indikator Negatif pakai dual axis — target di kiri (y), realisasi di kanan (y1)
  const data = {
    labels,
    datasets: [
      {
        type: 'bar',
        label: 'Target',
        data: targets,
        backgroundColor: 'rgba(0,48,135,0.15)',
        borderColor: 'rgba(0,48,135,0.45)',
        borderWidth: 1,
        borderRadius: 3,
        order: 2,
        yAxisID: 'y',
      },
      {
        type: 'bar',
        label: 'Realisasi',
        data: reals.map(v => (v === 0 || v === null || v === undefined) ? null : v),
        backgroundColor: bgColors.map(c => c === 'rgba(0,0,0,0)' ? c : c + 'dd'),
        borderColor: bgColors,
        borderWidth: 1.5,
        borderRadius: 3,
        order: 1,
        yAxisID: isNegatif ? 'y1' : 'y',
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: { size: 10, family: 'Segoe UI' },
          boxWidth: 10,
          padding: 10,
        },
      },
      tooltip: {
        backgroundColor: '#1e2a3a',
        titleFont: { size: 11 },
        bodyFont: { size: 10 },
        padding: 10,
        callbacks: {
          afterBody: (items) => {
            const i = items[0]?.dataIndex
            if (i !== undefined && pcts[i] !== undefined && pcts[i] > 0) {
              return [`Pencapaian: ${pcts[i].toFixed(1)}%`]
            }
          },
        },
      },
    },
    scales: {
      x: {
        ticks: { font: { size: 9 }, maxRotation: 0, color: '#6b7280' },
        grid: { display: false },
      },
      y: {
        position: 'left',
        ticks: { font: { size: 9 }, color: '#6b7280' },
        grid: { color: '#f0f4f8', lineWidth: 1 },
        beginAtZero: true,
        title: isNegatif
          ? { display: true, text: 'Target', font: { size: 9 }, color: '#003087' }
          : undefined,
      },
      ...(isNegatif ? {
        y1: {
          position: 'right',
          ticks: { font: { size: 9 }, color: '#16a34a' },
          grid: { drawOnChartArea: false },
          beginAtZero: true,
          title: { display: true, text: 'Realisasi', font: { size: 9 }, color: '#16a34a' },
        }
      } : {}),
    },
  }

  return (
    <div className="chart-card">
      <div className="chart-title">{title}</div>
      <div className="chart-wrap">
        <Bar data={data} options={options} />
      </div>
    </div>
  )
}
