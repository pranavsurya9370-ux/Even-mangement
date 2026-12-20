import { statusBadgeClass } from '../utils/formatters'

export default function StatusBadge({ status, label }) {
  return <span className={`badge ${statusBadgeClass(status)}`}>{label || status}</span>
}
