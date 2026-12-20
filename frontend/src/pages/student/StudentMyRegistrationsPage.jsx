import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StudentLayout from '../../layouts/StudentLayout'
import StatusBadge from '../../components/StatusBadge'
import ConfirmModal from '../../components/ConfirmModal'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'
import { formatDate, formatTime } from '../../utils/formatters'

export default function StudentMyRegistrationsPage() {
  const { showToast } = useToast()
  const [regs, setRegs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  const loadRegs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/registrations/my')
      setRegs(res.registrations || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRegs()
  }, [loadRegs])

  const handleCancel = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      const res = await apiRequest(`/registrations/${cancelTarget.id}/cancel`, { method: 'POST' })
      showToast(res.message || 'Registration cancelled.', 'success')
      setCancelTarget(null)
      await loadRegs()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <StudentLayout>
      <div className="page-header">
        <div>
          <h2>My Event Registrations</h2>
          <p className="page-subtitle">Track approval status, attendance, and certificate eligibility for your registered events.</p>
        </div>
        <Link to="/events" className="btn btn-primary">Browse Events</Link>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadRegs} />
        </div>
      )}

      <div className="card">
        {loading ? (
          <LoadingState message="Loading your registrations..." />
        ) : regs.length === 0 ? (
          <EmptyState
            title="No registrations yet"
            description="Explore upcoming college events and register to see them listed here."
            action={<Link to="/events" className="btn btn-primary btn-sm">Explore Events</Link>}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Date &amp; Time</th>
                  <th>Venue</th>
                  <th>Registration</th>
                  <th>Attendance</th>
                  <th>Certificate</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {regs.map((r) => {
                  const canCancel =
                    (r.status === 'Pending' || r.status === 'Approved') &&
                    r.event?.allow_cancellation &&
                    r.event?.event_status !== 'Completed' &&
                    r.event?.event_status !== 'Cancelled'

                  return (
                    <tr key={r.id}>
                      <td>
                        <div className="cell-primary">{r.event?.title}</div>
                        <div className="cell-sub">{r.event?.category} &middot; {r.event?.event_status}</div>
                      </td>
                      <td>
                        <div>{formatDate(r.event?.event_date)}</div>
                        <div className="cell-sub">{formatTime(r.event?.start_time)} – {formatTime(r.event?.end_time)}</div>
                      </td>
                      <td>{r.event?.venue}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td><StatusBadge status={r.attendance_status} /></td>
                      <td>
                        {r.certificate_eligible ? (
                          <StatusBadge status="Eligible" />
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </td>
                      <td>
                        <div className="table-actions">
                          <Link to={`/events/${r.event_id}`} className="btn btn-secondary btn-sm">
                            View
                          </Link>
                          {canCancel && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => setCancelTarget(r)}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Registration"
        message={`Cancel your registration for "${cancelTarget?.event?.title}"?`}
        confirmLabel="Confirm Cancellation"
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </StudentLayout>
  )
}
