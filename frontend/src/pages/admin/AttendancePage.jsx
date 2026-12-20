import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Search } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiDownload, apiRequest } from '../../services/api'

export default function AttendancePage() {
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [events, setEvents] = useState([])
  const [selectedEventId, setSelectedEventId] = useState(searchParams.get('event_id') || '')
  const [participants, setParticipants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    apiRequest('/events')
      .then((res) => {
        const list = res.events || []
        setEvents(list)
        if (!selectedEventId && list.length > 0) {
          setSelectedEventId(String(list[0].id))
        }
      })
      .catch((err) => setError(err.message))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const loadParticipants = useCallback(async () => {
    if (!selectedEventId) {
      setParticipants([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ status: 'Approved' })
      if (search.trim()) params.set('search', search.trim())
      const res = await apiRequest(`/events/${selectedEventId}/participants?${params.toString()}`)
      setParticipants(res.participants || [])
      setSelectedIds([])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [selectedEventId, search])

  useEffect(() => {
    const t = setTimeout(loadParticipants, 150)
    return () => clearTimeout(t)
  }, [loadParticipants])

  const toggleAll = (checked) => {
    setSelectedIds(checked ? participants.map((p) => p.id) : [])
  }

  const toggleOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const markSingle = async (regId, attendance_status) => {
    setBusy(true)
    try {
      await apiRequest(`/events/${selectedEventId}/participants/${regId}/attendance`, {
        method: 'PATCH',
        body: { attendance_status },
      })
      setParticipants((prev) =>
        prev.map((p) => (p.id === regId ? { ...p, attendance_status } : p))
      )
      showToast(`Attendance marked as ${attendance_status}.`, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const markBulk = async (attendance_status) => {
    if (selectedIds.length === 0) return
    setBusy(true)
    try {
      const res = await apiRequest(`/events/${selectedEventId}/participants/attendance/bulk`, {
        method: 'POST',
        body: { registration_ids: selectedIds, attendance_status },
      })
      showToast(res.message, 'success')
      await loadParticipants()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const presentCount = participants.filter((p) => p.attendance_status === 'Present').length
  const absentCount = participants.filter((p) => p.attendance_status === 'Absent').length
  const unmarkedCount = participants.filter((p) => p.attendance_status === 'Not Marked').length

  return (
    <AdminLayout titleOverride="Attendance">
      <div className="page-header">
        <div>
          <h2>Attendance Tracking</h2>
          <p className="page-subtitle">Mark attendance individually or in bulk for approved event participants.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!selectedEventId}
          onClick={() => apiDownload(`/events/${selectedEventId}/participants/export?status=Approved`, `attendance_${selectedEventId}.xlsx`)}
        >
          <Download size={14} /> Export Attendance Excel
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadParticipants} />
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div className="form-group" style={{ minWidth: 280, flex: 1, maxWidth: 460 }}>
            <label className="form-label">Select Event</label>
            <select
              className="form-select"
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value)
                setSearchParams(e.target.value ? { event_id: e.target.value } : {})
              }}
            >
              {events.length === 0 ? (
                <option value="">No events available</option>
              ) : (
                events.map((ev) => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))
              )}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 16, fontSize: 13 }}>
            <span><strong>Present:</strong> {presentCount}</span>
            <span><strong>Absent:</strong> {absentCount}</span>
            <span><strong>Not Marked:</strong> {unmarkedCount}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          <div className="toolbar-search">
            <Search size={15} />
            <input
              type="text"
              className="form-input"
              placeholder="Search approved participants..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="quick-actions">
            <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)', alignSelf: 'center' }}>
              {selectedIds.length} selected:
            </span>
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={busy || selectedIds.length === 0}
              onClick={() => markBulk('Present')}
            >
              Mark Present
            </button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              disabled={busy || selectedIds.length === 0}
              onClick={() => markBulk('Absent')}
            >
              Mark Absent
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy || selectedIds.length === 0}
              onClick={() => markBulk('Not Marked')}
            >
              Reset
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading attendance sheet..." />
        ) : participants.length === 0 ? (
          <EmptyState title="No approved participants" description="Only approved participants appear on the attendance sheet." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.length === participants.length && participants.length > 0}
                      onChange={(e) => toggleAll(e.target.checked)}
                    />
                  </th>
                  <th>Student Name</th>
                  <th>PRN / ID</th>
                  <th>Department</th>
                  <th>Year / Class</th>
                  <th>Current Status</th>
                  <th>Quick Mark</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleOne(p.id)}
                      />
                    </td>
                    <td>
                      <div className="cell-primary">{p.student_name}</div>
                      <div className="cell-sub">{p.student_email}</div>
                    </td>
                    <td>{p.prn}</td>
                    <td>{p.department}</td>
                    <td>{p.academic_year}</td>
                    <td><StatusBadge status={p.attendance_status} /></td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${p.attendance_status === 'Present' ? 'btn-success' : 'btn-secondary'}`}
                          disabled={busy}
                          onClick={() => markSingle(p.id, 'Present')}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${p.attendance_status === 'Absent' ? 'btn-danger' : 'btn-secondary'}`}
                          disabled={busy}
                          onClick={() => markSingle(p.id, 'Absent')}
                        >
                          Absent
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={busy}
                          onClick={() => markSingle(p.id, 'Not Marked')}
                        >
                          Reset
                        </button>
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
