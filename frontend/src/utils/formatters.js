export function formatDate(isoDate) {
  if (!isoDate) return '—'
  const datePart = String(isoDate).slice(0, 10)
  const [y, m, d] = datePart.split('-').map(Number)
  if (!y || !m || !d) return datePart
  const dt = new Date(y, m - 1, d)
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatDateTime(isoString) {
  if (!isoString) return '—'
  const dt = new Date(isoString)
  if (Number.isNaN(dt.getTime())) return String(isoString)
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatTime(hhmm) {
  if (!hhmm) return '—'
  const [hStr, mStr] = String(hhmm).split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${period}`
}

export function formatFee(fee) {
  const num = Number(fee || 0)
  if (!num) return 'Free'
  return `₹${num.toFixed(2)}`
}

export function getInitials(name) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function statusBadgeClass(status) {
  switch (status) {
    case 'Open':
    case 'Approved':
    case 'Present':
    case 'Eligible':
      return 'badge-success'
    case 'Pending':
    case 'Ongoing':
      return 'badge-warning'
    case 'Rejected':
    case 'Cancelled':
    case 'Absent':
      return 'badge-danger'
    case 'Upcoming':
      return 'badge-info'
    case 'Closed':
    case 'Completed':
    case 'Not Marked':
    default:
      return 'badge-neutral'
  }
}
