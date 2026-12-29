import React from 'react'

export default function LoadingOverlay({ show }) {
  if (!show) return null
  return (
    <div className="loading-overlay">
      <div className="spinner" />
      <div className="loading-text">Membaca data Excel...</div>
    </div>
  )
}
