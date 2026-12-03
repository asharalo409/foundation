function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val)
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"'
  }
  return s
}

function escapeHtml(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val)
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function exportCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): boolean {
  if (!rows.length) return false
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map(r => r.map(escapeCsvCell).join(',')),
  ]
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    try {
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {}
  }, 150)
  return true
}

export function exportPdf({
  title,
  subtitle,
  headers,
  rows,
  orgName = 'মানবসেবা ফাউন্ডেশন',
  summaryLines = [],
}: {
  title: string
  subtitle?: string
  headers: string[]
  rows: (string | number | null | undefined)[][]
  orgName?: string
  summaryLines?: string[]
}): boolean {
  if (!rows.length) return false

  const nowStr = new Date().toLocaleString('bn-BD')
  const thHtml = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')
  const rowsHtml = rows
    .map(
      r =>
        `<tr>${r.map(c => `<td>${escapeHtml(c ?? '-')}</td>`).join('')}</tr>`
    )
    .join('')
  const summaryHtml = summaryLines.length
    ? `<div class="summary">${summaryLines.map(s => `<span>${escapeHtml(s)}</span>`).join('')}</div>`
    : ''

  const html = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body {
    font-family: 'Noto Sans Bengali', 'Hind Siliguri', system-ui, -apple-system, sans-serif;
    color: #0f172a;
    margin: 0;
    padding: 0;
    font-size: 12px;
    line-height: 1.45;
  }
  .head {
    border-bottom: 2px solid #AF50FF;
    padding-bottom: 10px;
    margin-bottom: 12px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
  }
  .org { font-size: 18px; font-weight: 800; color: #AF50FF; margin: 0; }
  .title { font-size: 14px; font-weight: 700; margin: 3px 0 0; }
  .sub { font-size: 11px; color: #475569; margin: 2px 0 0; }
  .meta { font-size: 10px; color: #64748b; text-align: right; white-space: nowrap; }
  .summary {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 12px;
    margin-bottom: 12px;
    font-size: 11px;
    font-weight: 700;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
    word-break: break-word;
  }
  th {
    background: #ecfdf5;
    color: #065f46;
    font-weight: 700;
    font-size: 11px;
  }
  tr:nth-child(even) td { background: #f8fafc; }
  .foot {
    margin-top: 14px;
    font-size: 10px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
</style>
</head>
<body>
  <div class="head">
    <div>
      <p class="org">${escapeHtml(orgName)}</p>
      <p class="title">${escapeHtml(title)}</p>
      ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ''}
    </div>
    <div class="meta">প্রস্তুতের সময়:<br/>${escapeHtml(nowStr)}</div>
  </div>
  ${summaryHtml}
  <table>
    <thead><tr>${thHtml}</tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="foot">
    <span>${escapeHtml(orgName)} · স্বচ্ছতা ও প্রশাসনিক প্রতিবেদন</span>
    <span>মোট রেকর্ড: ${rows.length.toLocaleString('bn-BD')} টি</span>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    try { document.body.removeChild(iframe) } catch {}
    return false
  }

  doc.open()
  doc.write(html)
  doc.close()

  const win = iframe.contentWindow
  const cleanup = () => {
    setTimeout(() => {
      try {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
      } catch {}
    }, 500)
  }

  win.onafterprint = cleanup
  setTimeout(() => {
    try {
      win.focus()
      win.print()
    } catch {}
    setTimeout(cleanup, 2500)
  }, 180)

  return true
}
