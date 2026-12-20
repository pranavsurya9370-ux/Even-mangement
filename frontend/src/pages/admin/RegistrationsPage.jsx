import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'
import { formatDateTime } from '../../utils/formatters'

export default function RegistrationsPage() {
  const { showToast } = useToast()
  const [regs, setRegs] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const [search, setSearch] = useState('')
  const [eventId, setEventId] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    apiRequest('/events')
      .then((res) => setEvents(res.events || []))
      .catch(() => {})
  }, [])

  const loadRegs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (eventId) params.set('event_id', eventId)
      if (statusFilter) params.set('status', statusFilter)
      const res = await apiRequest(`/registrations?${params.toString()}`)
      setRegs(res.registrations || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [search, eventId, statusFilter])

  useEffect(() => {
    const t = setTimeout(loadRegs, 180)
    return () => clearTimeout(t)
  }, [loadRegs])

  const updateStatus = async (regId, newStatus) => {
    setBusyId(regId)
    try {
      const res = await apiRequest(`/registrations/${regId}/status`, {
        method: 'PATCH',
        body: { status: newStatus },
      })
      showToast(res.message || `Status set to ${newStatus}.`, 'success')
      await loadRegs()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AdminLayout titleOverride="Registrations">
      <div className="page-header">
        <div>
          <h2>Student Registrations</h2>
          <p className="page-subtitle">Review, approve, or reject registrations across all events.</p>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadRegs} />
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input
              type="text"
              className="form-input"
              placeholder="Search student, PRN, email, event..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="form-select" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">All Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </select>

          <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading registrations..." />
        ) : regs.length === 0 ? (
          <EmptyState title="No registrations found" description="Try changing the active filters." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>PRN / ID</th>
                  <th>Department &amp; Year</th>
                  <th>Event</th>
                  <th>Registered On</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {regs.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="cell-primary">{r.student_name}</div>
                      <div className="cell-sub">{r.student_email} &middot; {r.contact_number}</div>
                    </td>
                    <td>{r.prn}</td>
                    <td>
                      <div>{r.department}</div>
                      <div className="cell-sub">{r.academic_year}</div>
                    </td>
                    <td>
                      <Link to={`/admin/events/${r.event_id}`}>{r.event?.title || `Event #${r.event_id}`}</Link>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.registered_at)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      <div className="table-actions">
                        {r.status !== 'Approved' && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={busyId === r.id}
                            onClick={() => updateStatus(r.id, 'Approved')}
                          >
                            Approve
                          </button>
                        )}
                        {r.status !== 'Rejected' && r.status !== 'Cancelled' && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            disabled={busyId === r.id}
                            onClick={() => updateStatus(r.id, 'Rejected')}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
