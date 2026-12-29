import React from 'react'

export default function DataTable({ rows }) {
  if (!rows || rows.length === 0) {
    return <p style={{ color: 'var(--gray)', padding: '16px' }}>Sheet tidak memiliki data.</p>
  }

  const filtered = rows.filter(r => r && r.some(c => c !== '' && c !== null))
  if (filtered.length === 0) return null

  const header = filtered[0]
  const body   = filtered.slice(1)

  function getClass(val, colIdx) {
    const hdr = String(header[colIdx] ?? '')
    const str = String(val ?? '')
    const num = parseFloat(str.replace('%', '').replace(',', '.'))
    if (!isNaN(num) && (str.includes('%') || hdr.includes('%'))) {
      if (num >= 100) return 'c-ok'
      if (num >= 90)  return 'c-warn'
      return 'c-bad'
    }
    return ''
  }

  function display(val, colIdx) {
    const hdr = String(header[colIdx] ?? '')
    const str = String(val ?? '')
    const num = parseFloat(str.replace('%', '').replace(',', '.'))
    if (!isNaN(num) && (str.includes('%') || hdr.includes('%'))) {
      return num.toFixed(2) + '%'
    }
    return str
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            {header.map((h, i) => <th key={i}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri}>
              {header.map((_, ci) => (
                <td key={ci} className={getClass(row[ci], ci)}>
                  {display(row[ci], ci)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
