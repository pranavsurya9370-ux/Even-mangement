import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Copy } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import ConfirmModal from '../../components/ConfirmModal'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'
import { formatDate } from '../../utils/formatters'

export default function EventsListPage() {
  const { showToast } = useToast()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [eventStatusFilter, setEventStatusFilter] = useState('')
  const [regStatusFilter, setRegStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('event_date')
  const [sortDir, setSortDir] = useState('asc')

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadEvents = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (eventStatusFilter) params.set('event_status', eventStatusFilter)
      if (regStatusFilter) params.set('registration_status', regStatusFilter)
      params.set('sort_by', sortBy)
      params.set('sort_dir', sortDir)
      const res = await apiRequest(`/events?${params.toString()}`)
      setEvents(res.events || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [search, eventStatusFilter, regStatusFilter, sortBy, sortDir])

  useEffect(() => {
    const t = setTimeout(loadEvents, 180)
    return () => clearTimeout(t)
  }, [loadEvents])

  const handleCopyLink = async (ev) => {
    const link = `${window.location.origin}/events/${ev.id}`
    try {
      await navigator.clipboard.writeText(link)
      showToast(`Registration link copied for "${ev.title}".`, 'success')
    } catch {
      window.prompt('Copy this registration link:', link)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiRequest(`/events/${deleteTarget.id}`, { method: 'DELETE' })
      showToast('Event deleted successfully.', 'success')
      setDeleteTarget(null)
      await loadEvents()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AdminLayout titleOverride="Events">
      <div className="page-header">
        <div>
          <h2>Event Management</h2>
          <p className="page-subtitle">Create, edit, filter, and manage all college events.</p>
        </div>
        <div className="header-actions">
          <Link to="/admin/events/new" className="btn btn-primary">
            <Plus size={15} />
            Create Event
          </Link>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadEvents} />
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input
              type="text"
              className="form-input"
              placeholder="Search event, venue, organizer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            value={eventStatusFilter}
            onChange={(e) => setEventStatusFilter(e.target.value)}
          >
            <option value="">All Event Statuses</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            className="form-select"
            value={regStatusFilter}
            onChange={(e) => setRegStatusFilter(e.target.value)}
          >
            <option value="">All Registration Statuses</option>
            <option value="Open">Registration Open</option>
            <option value="Closed">Registration Closed</option>
          </select>

          <select
            className="form-select"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(':')
              setSortBy(field)
              setSortDir(dir)
            }}
          >
            <option value="event_date:asc">Date (Earliest first)</option>
            <option value="event_date:desc">Date (Latest first)</option>
            <option value="title:asc">Name (A–Z)</option>
            <option value="created_at:desc">Recently Created</option>
            <option value="max_capacity:desc">Capacity (High–Low)</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No events found"
            description="Adjust your filters or create a new college event."
            action={<Link to="/admin/events/new" className="btn btn-primary btn-sm">Create Event</Link>}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event Name</th>
                  <th>Event Date</th>
                  <th>Venue</th>
                  <th>Category</th>
                  <th>Registered</th>
                  <th>Available Seats</th>
                  <th>Registration</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td>
                      <Link to={`/admin/events/${ev.id}`} className="cell-primary">{ev.title}</Link>
                      <div className="cell-sub">{ev.organizer}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(ev.event_date)}</td>
                    <td>{ev.venue}</td>
                    <td>{ev.category}</td>
                    <td>{ev.registered_count}</td>
                    <td>{ev.available_seats} / {ev.max_capacity}</td>
                    <td><StatusBadge status={ev.registration_status} /></td>
                    <td><StatusBadge status={ev.event_status} /></td>
                    <td>
                      <div className="table-actions">
                        <Link to={`/admin/events/${ev.id}`} className="btn btn-secondary btn-sm">View</Link>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleCopyLink(ev)}
                          title="Copy student registration link"
                        >
                          <Copy size={13} /> Link
                        </button>
                        <Link to={`/admin/events/${ev.id}/edit`} className="btn btn-secondary btn-sm">Edit</Link>
                        <Link to={`/admin/participants?event_id=${ev.id}`} className="btn btn-secondary btn-sm">Participants</Link>
                        <Link to={`/admin/attendance?event_id=${ev.id}`} className="btn btn-secondary btn-sm">Attendance</Link>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setDeleteTarget(ev)}
                        >
                          Delete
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Event"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"? All associated participant registrations (${deleteTarget?.total_registrations_all || 0}) will also be removed.`}
        confirmLabel="Delete Event"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  )
}
