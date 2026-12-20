import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Edit, Trash2, Users, CheckSquare, Award, Copy, Check, ExternalLink } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import ConfirmModal from '../../components/ConfirmModal'
import { ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiDownload, apiRequest, resolvePosterUrl } from '../../services/api'
import { formatDate, formatFee, formatTime } from '../../utils/formatters'

export default function EventDetailPage() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const registrationLink = event ? `${window.location.origin}/events/${event.id}` : ''

  const handleCopyLink = async () => {
    if (!registrationLink) return
    try {
      await navigator.clipboard.writeText(registrationLink)
      setCopiedLink(true)
      showToast('Registration link copied to clipboard.', 'success')
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      window.prompt('Copy this registration link:', registrationLink)
    }
  }

  const loadEvent = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest(`/events/${eventId}`)
      setEvent(res.event)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadEvent()
  }, [loadEvent])

  const handleStatusChange = async (field, value) => {
    setUpdatingStatus(true)
    try {
      const res = await apiRequest(`/events/${eventId}/status`, {
        method: 'PATCH',
        body: { [field]: value },
      })
      setEvent(res.event)
      showToast('Status updated.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await apiRequest(`/events/${eventId}`, { method: 'DELETE' })
      showToast('Event deleted.', 'success')
      navigate('/admin/events')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  const handleExportParticipants = async () => {
    try {
      await apiDownload(`/events/${eventId}/participants/export`, `participants_event_${eventId}.xlsx`)
      showToast('Participant list exported.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleExportCertificate = async () => {
    try {
      await apiDownload(`/certificate/events/${eventId}/export`, `certificate_eligible_event_${eventId}.xlsx`)
      showToast('Certificate-eligible Excel exported.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const poster = resolvePosterUrl(event?.poster_url)

  return (
    <AdminLayout titleOverride={event ? event.title : 'Event Details'}>
      <div style={{ marginBottom: 14 }}>
        <Link to="/admin/events" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} /> Back to Events
        </Link>
      </div>

      {loading ? (
        <div className="card"><LoadingState message="Loading event details..." /></div>
      ) : error || !event ? (
        <ErrorAlert message={error || 'Event not found.'} onRetry={loadEvent} />
      ) : (
        <div className="stack-20">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <div className="event-card-badges" style={{ marginBottom: 6 }}>
                <span className="badge badge-neutral">{event.category}</span>
                <StatusBadge status={event.event_status} />
                <StatusBadge status={event.registration_status} label={`Registration: ${event.registration_status}`} />
              </div>
              <h2>{event.title}</h2>
              <p className="page-subtitle">Organized by {event.organizer}</p>
            </div>
            <div className="header-actions">
              <Link to={`/admin/events/${event.id}/edit`} className="btn btn-secondary btn-sm">
                <Edit size={14} /> Edit Event
              </Link>
              <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>

          <div className="stats-grid-4" style={{ display: 'grid', gap: 12 }}>
            <div className="stat-card">
              <div className="stat-label">Registered / Capacity</div>
              <div className="stat-value">{event.registered_count} / {event.max_capacity}</div>
              <div className="stat-hint">{event.available_seats} seat(s) available</div>
            </div>
            <div className="stat-card stat-success">
              <div className="stat-label">Approved</div>
              <div className="stat-value">{event.approved_count}</div>
              <div className="stat-hint">{event.pending_count} pending approval</div>
            </div>
            <div className="stat-card stat-info">
              <div className="stat-label">Attendance (Present)</div>
              <div className="stat-value">{event.present_count}</div>
              <div className="stat-hint">{event.absent_count} absent</div>
            </div>
            <div className="stat-card stat-warning">
              <div className="stat-label">Certificate Eligible</div>
              <div className="stat-value">{event.eligible_for_certificate_count}</div>
              <div className="stat-hint">
                {event.certificate_requires_attendance ? 'Approved + Present' : 'Approved only'}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Management Actions</h3>
            </div>
            <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <div className="quick-actions">
                <Link to={`/admin/participants?event_id=${event.id}`} className="btn btn-primary btn-sm">
                  <Users size={14} /> Manage Participants
                </Link>
                <Link to={`/admin/attendance?event_id=${event.id}`} className="btn btn-secondary btn-sm">
                  <CheckSquare size={14} /> Mark Attendance
                </Link>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportParticipants}>
                  <Download size={14} /> Export Participants Excel
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCertificate}>
                  <Award size={14} /> Export Certificate Excel
                </button>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Event Status:</label>
                <select
                  className="form-select"
                  style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
                  value={event.event_status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange('event_status', e.target.value)}
                >
                  <option value="Upcoming">Upcoming</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>

                <label style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Registration:</label>
                <select
                  className="form-select"
                  style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
                  value={event.registration_status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange('registration_status', e.target.value)}
                >
                  <option value="Open">Open</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header"><h3 className="card-title">Event Details</h3></div>
              <div className="card-body stack-16">
                <div>
                  <div className="detail-item-label">Description</div>
                  <p style={{ whiteSpace: 'pre-wrap', marginTop: 4, color: 'var(--color-text-secondary)' }}>
                    {event.description}
                  </p>
                </div>
                <div className="detail-grid">
                  <div>
                    <div className="detail-item-label">Event Date</div>
                    <div className="detail-item-value">{formatDate(event.event_date)}</div>
                  </div>
                  <div>
                    <div className="detail-item-label">Timing</div>
                    <div className="detail-item-value">{formatTime(event.start_time)} – {formatTime(event.end_time)}</div>
                  </div>
                  <div>
                    <div className="detail-item-label">Venue</div>
                    <div className="detail-item-value">{event.venue}</div>
                  </div>
                  <div>
                    <div className="detail-item-label">Registration Fee</div>
                    <div className="detail-item-value">{formatFee(event.registration_fee)}</div>
                  </div>
                  <div>
                    <div className="detail-item-label">Registration Window</div>
                    <div className="detail-item-value">
                      {formatDate(event.registration_start_date)} – {formatDate(event.registration_end_date)}
                    </div>
                  </div>
                  <div>
                    <div className="detail-item-label">Approval Mode</div>
                    <div className="detail-item-value">
                      {event.requires_approval ? 'Admin approval required' : 'Auto-approved'}
                    </div>
                  </div>
                  <div>
                    <div className="detail-item-label">Coordinator</div>
                    <div className="detail-item-value">{event.coordinator_name}</div>
                  </div>
                  <div>
                    <div className="detail-item-label">Coordinator Contact</div>
                    <div className="detail-item-value">{event.coordinator_contact}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3 className="card-title">Event Poster &amp; Integration</h3></div>
              <div className="card-body stack-16">
                {poster ? (
                  <img src={poster} alt={event.title} className="poster-preview" />
                ) : (
                  <div style={{ padding: 28, textAlign: 'center', background: 'var(--color-surface-alt)', border: '1px dashed var(--color-border-strong)', borderRadius: 4, color: 'var(--color-text-muted)' }}>
                    No poster uploaded for this event.
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                  <div className="detail-item-label" style={{ marginBottom: 6 }}>Student Registration Link</div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      type="text"
                      className="form-input"
                      readOnly
                      value={registrationLink}
                      onFocus={(e) => e.target.select()}
                      style={{ fontSize: 12.5, padding: '6px 9px', background: 'var(--color-surface-alt)' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleCopyLink}
                    >
                      {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                      {copiedLink ? 'Copied' : 'Copy'}
                    </button>
                    <a
                      href={registrationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                      title="Open registration page"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                  <p className="form-hint" style={{ marginTop: 4 }}>
                    Share this link with students via WhatsApp, email, or notices. Students sign in (or register) and submit the form for this event.
                  </p>
                </div>

                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                  <div className="detail-item-label" style={{ marginBottom: 4 }}>Certificate Automation API Endpoint</div>
                  <div className="code-box">GET /api/certificate/events/{event.id}/eligible</div>
                  <p className="form-hint" style={{ marginTop: 4 }}>
                    Returns JSON of eligible participants for external Certificate Automation systems.
                    Accessible with a staff token or <code>X-API-Key</code> header.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmDelete}
        title="Delete Event"
        message={`Permanently delete "${event?.title}" and all associated registrations?`}
        confirmLabel="Delete Event"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </AdminLayout>
  )
}
