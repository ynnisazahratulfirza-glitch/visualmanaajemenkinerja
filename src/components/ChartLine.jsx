import React from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale,
  LineElement, PointElement,
  Tooltip, Legend, Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend, Filler)

export default function ChartLine({ title, labels, targetVals, realVals, color }) {
  const data = {
    labels,
    datasets: [
      {
        label: 'Target',
        data: targetVals,
        borderColor: '#94a3b8',
        backgroundColor: 'transparent',
        borderWidth: 2,
        borderDash: [6, 4],
        pointBackgroundColor: '#fff',
        pointBorderColor: '#94a3b8',
        pointBorderWidth: 2,
        pointRadius: 4,
        tension: 0.4,
        fill: false,
      },
      {
        label: 'Realisasi',
        data: realVals,
        borderColor: color,
        backgroundColor: color + '18',
        borderWidth: 2.5,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: '#fff',
        pointBorderColor: color,
        pointBorderWidth: 2.5,
        fill: true,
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
          padding: 12,
        },
      },
      tooltip: {
        backgroundColor: '#1e2a3a',
        titleFont: { size: 11 },
        bodyFont: { size: 10 },
        padding: 10,
      },
    },
    scales: {
      x: {
        ticks: { font: { size: 9 }, color: '#6b7280' },
        grid: { display: false },
      },
      y: {
        ticks: { font: { size: 9 }, color: '#6b7280' },
        grid: { color: '#f0f4f8', lineWidth: 1 },
        beginAtZero: false,
      },
    },
  }

  return (
    <div className="chart-card">
      <div className="chart-title">{title}</div>
      <div className="chart-wrap">
        <Line data={data} options={options} />
      </div>
    </div>
  )
}