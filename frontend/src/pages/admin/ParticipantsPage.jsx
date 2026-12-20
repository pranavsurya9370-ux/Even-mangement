import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Award, Download, Search } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiDownload, apiRequest } from '../../services/api'
import { formatDateTime } from '../../utils/formatters'

export default function ParticipantsPage() {
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialEventId = searchParams.get('event_id') || ''

  const [events, setEvents] = useState([])
  const [selectedEventId, setSelectedEventId] = useState(initialEventId)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [participants, setParticipants] = useState([])
  const [departments, setDepartments] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const [search, setSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    setLoadingEvents(true)
    apiRequest('/events')
      .then((res) => {
        const list = res.events || []
        setEvents(list)
        if (!selectedEventId && list.length > 0) {
          setSelectedEventId(String(list[0].id))
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingEvents(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const loadParticipants = useCallback(async () => {
    if (!selectedEventId) {
      setParticipants([])
      setSelectedEvent(null)
      return
    }
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (deptFilter) params.set('department', deptFilter)
      if (statusFilter) params.set('status', statusFilter)
      const res = await apiRequest(`/events/${selectedEventId}/participants?${params.toString()}`)
      setSelectedEvent(res.event)
      setParticipants(res.participants || [])
      setDepartments(res.departments || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [selectedEventId, search, deptFilter, statusFilter])

  useEffect(() => {
    const t = setTimeout(loadParticipants, 180)
    return () => clearTimeout(t)
  }, [loadParticipants])

  const handleEventChange = (id) => {
    setSelectedEventId(id)
    setDeptFilter('')
    setSearch('')
    setStatusFilter('')
    setSearchParams(id ? { event_id: id } : {})
  }

  const updateRegStatus = async (regId, status) => {
    setBusyId(regId)
    try {
      const res = await apiRequest(`/registrations/${regId}/status`, {
        method: 'PATCH',
        body: { status },
      })
      showToast(res.message, 'success')
      await loadParticipants()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const updateAttendance = async (regId, attendance_status) => {
    setBusyId(regId)
    try {
      const res = await apiRequest(`/events/${selectedEventId}/participants/${regId}/attendance`, {
        method: 'PATCH',
        body: { attendance_status },
      })
      showToast(res.message, 'success')
      await loadParticipants()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const handleExport = async () => {
    if (!selectedEventId) return
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (deptFilter) params.set('department', deptFilter)
    if (statusFilter) params.set('status', statusFilter)
    try {
      await apiDownload(
        `/events/${selectedEventId}/participants/export?${params.toString()}`,
        `participants_event_${selectedEventId}.xlsx`
      )
      showToast('Participant Excel exported.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleCertExport = async () => {
    if (!selectedEventId) return
    try {
      await apiDownload(
        `/certificate/events/${selectedEventId}/export`,
        `certificate_eligible_event_${selectedEventId}.xlsx`
      )
      showToast('Certificate-eligible Excel exported.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <AdminLayout titleOverride="Participants">
      <div className="page-header">
        <div>
          <h2>Participant Management</h2>
          <p className="page-subtitle">View, filter, approve, track attendance, and export participants for any event.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCertExport} disabled={!selectedEventId}>
            <Award size={14} /> Export Certificate Excel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleExport} disabled={!selectedEventId}>
            <Download size={14} /> Export Excel
          </button>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadParticipants} />
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div className="form-group" style={{ minWidth: 280, flex: 1, maxWidth: 460 }}>
            <label className="form-label">Select Event</label>
            <select
              className="form-select"
              value={selectedEventId}
              disabled={loadingEvents}
              onChange={(e) => handleEventChange(e.target.value)}
            >
              {events.length === 0 ? (
                <option value="">No events available</option>
              ) : (
                events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.registered_count}/{ev.max_capacity})
                  </option>
                ))
              )}
            </select>
          </div>

          {selectedEvent && (
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13 }}>
              <div><strong>Approved:</strong> {selectedEvent.approved_count}</div>
              <div><strong>Pending:</strong> {selectedEvent.pending_count}</div>
              <div><strong>Present:</strong> {selectedEvent.present_count}</div>
              <div><strong>Cert. Eligible:</strong> {selectedEvent.eligible_for_certificate_count}</div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input
              type="text"
              className="form-input"
              placeholder="Search name, PRN, email, contact..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="form-select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Registration Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {loading || loadingEvents ? (
          <LoadingState message="Loading participants..." />
        ) : !selectedEventId ? (
          <EmptyState title="No event selected" description="Create an event first to manage participants." />
        ) : participants.length === 0 ? (
          <EmptyState title="No participants found" description="No registrations match the current filters for this event." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>PRN / ID</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Year / Class</th>
                  <th>Contact</th>
                  <th>Reg. Date</th>
                  <th>Status</th>
                  <th>Attendance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p) => (
                  <tr key={p.id}>
                    <td className="cell-primary">{p.student_name}</td>
                    <td>{p.prn}</td>
                    <td>{p.student_email}</td>
                    <td>{p.department}</td>
                    <td>{p.academic_year}</td>
                    <td>{p.contact_number}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(p.registered_at)}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>
                      {p.status === 'Approved' ? (
                        <select
                          className="form-select"
                          style={{ padding: '4px 6px', fontSize: 12, width: 112 }}
                          value={p.attendance_status}
                          disabled={busyId === p.id}
                          onChange={(e) => updateAttendance(p.id, e.target.value)}
                        >
                          <option value="Not Marked">Not Marked</option>
                          <option value="Present">Present</option>
                          <option value="Absent">Absent</option>
                        </select>
                      ) : (
                        <StatusBadge status={p.attendance_status} />
                      )}
                    </td>
                    <td>
                      <div className="table-actions">
                        {p.status !== 'Approved' && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={busyId === p.id}
                            onClick={() => updateRegStatus(p.id, 'Approved')}
                          >
                            Approve
                          </button>
                        )}
                        {p.status !== 'Rejected' && p.status !== 'Cancelled' && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            disabled={busyId === p.id}
                            onClick={() => updateRegStatus(p.id, 'Rejected')}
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
