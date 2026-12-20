import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Clock, MapPin, User, Phone, Users } from 'lucide-react'
import StudentLayout from '../../layouts/StudentLayout'
import StatusBadge from '../../components/StatusBadge'
import ConfirmModal from '../../components/ConfirmModal'
import { ErrorAlert, LoadingState } from '../../components/States'
import { useAuth } from '../../context/AuthContext'
import { useConfig } from '../../context/ConfigContext'
import { useToast } from '../../context/ToastContext'
import { apiRequest, resolvePosterUrl } from '../../services/api'
import { formatDate, formatFee, formatTime } from '../../utils/formatters'

export default function StudentEventDetailPage() {
  const { eventId } = useParams()
  const { user, isStaff } = useAuth()
  const { config } = useConfig()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    student_name: '',
    prn: '',
    student_email: '',
    department: '',
    academic_year: '',
    contact_number: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)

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

  useEffect(() => {
    if (user) {
      setForm({
        student_name: user.full_name || '',
        prn: user.prn || '',
        student_email: user.email || '',
        department: user.department || '',
        academic_year: user.academic_year || '',
        contact_number: user.contact_number || '',
      })
    }
  }, [user])

  const handleRegister = async (e) => {
    e.preventDefault()
    setSubmitError('')
    const errs = {}
    if (!form.student_name.trim()) errs.student_name = 'Student name is required.'
    if (!form.prn.trim()) errs.prn = 'PRN / Student ID is required.'
    if (!form.student_email.trim()) errs.student_email = 'College email is required.'
    if (!form.department.trim()) errs.department = 'Department is required.'
    if (!form.academic_year.trim()) errs.academic_year = 'Academic year / class is required.'
    if (!form.contact_number.trim()) errs.contact_number = 'Contact number is required.'
    if (Object.keys(errs).length) {
      setFieldErrors(errs)
      return
    }

    setSubmitting(true)
    try {
      const res = await apiRequest('/registrations', {
        method: 'POST',
        body: { event_id: Number(eventId), ...form },
      })
      showToast(res.message || 'Registered successfully!', 'success')
      await loadEvent()
    } catch (err) {
      setSubmitError(err.message)
      if (err.fields) setFieldErrors(err.fields)
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelRegistration = async () => {
    if (!event?.my_registration) return
    setCancelling(true)
    try {
      const res = await apiRequest(`/registrations/${event.my_registration.id}/cancel`, { method: 'POST' })
      showToast(res.message || 'Registration cancelled.', 'success')
      setConfirmCancel(false)
      await loadEvent()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setCancelling(false)
    }
  }

  const poster = resolvePosterUrl(event?.poster_url)
  const myReg = event?.my_registration
  const hasActiveReg = myReg && myReg.status !== 'Cancelled'

  return (
    <StudentLayout>
      <div style={{ marginBottom: 14 }}>
        <Link to="/events" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} />
          Back to Events
        </Link>
      </div>

      {loading ? (
        <div className="card"><LoadingState message="Loading event details..." /></div>
      ) : error || !event ? (
        <ErrorAlert message={error || 'Event not found.'} onRetry={loadEvent} />
      ) : (
        <div className="grid-2" style={{ alignItems: 'start', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)' }}>
          <div className="card">
            {poster && (
              <img
                src={poster}
                alt={event.title}
                style={{ width: '100%', maxHeight: 300, objectFit: 'cover', borderBottom: '1px solid var(--color-border)' }}
              />
            )}
            <div className="card-body stack-16">
              <div>
                <div className="event-card-badges" style={{ marginBottom: 8 }}>
                  <span className="badge badge-neutral">{event.category}</span>
                  <StatusBadge status={event.event_status} />
                  <StatusBadge status={event.registration_status} label={`Registration: ${event.registration_status}`} />
                </div>
                <h2 style={{ fontSize: 21, fontWeight: 700, color: 'var(--color-navy)' }}>{event.title}</h2>
                <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 4 }}>
                  Organized by {event.organizer}
                </p>
              </div>

              <div>
                <div className="detail-item-label" style={{ marginBottom: 4 }}>Event Description</div>
                <p style={{ whiteSpace: 'pre-wrap', color: 'var(--color-text-secondary)', fontSize: 13.5 }}>
                  {event.description}
                </p>
              </div>

              <div className="detail-grid" style={{ paddingTop: 12, borderTop: '1px solid var(--color-border)' }}>
                <div>
                  <div className="detail-item-label"><Calendar size={12} style={{ verticalAlign: -1 }} /> Event Date</div>
                  <div className="detail-item-value">{formatDate(event.event_date)}</div>
                </div>
                <div>
                  <div className="detail-item-label"><Clock size={12} style={{ verticalAlign: -1 }} /> Timing</div>
                  <div className="detail-item-value">{formatTime(event.start_time)} – {formatTime(event.end_time)}</div>
                </div>
                <div>
                  <div className="detail-item-label"><MapPin size={12} style={{ verticalAlign: -1 }} /> Venue</div>
                  <div className="detail-item-value">{event.venue}</div>
                </div>
                <div>
                  <div className="detail-item-label"><Users size={12} style={{ verticalAlign: -1 }} /> Seats</div>
                  <div className="detail-item-value">
                    {event.available_seats} available / {event.max_capacity} total ({event.registered_count} registered)
                  </div>
                </div>
                <div>
                  <div className="detail-item-label"><User size={12} style={{ verticalAlign: -1 }} /> Coordinator</div>
                  <div className="detail-item-value">{event.coordinator_name}</div>
                </div>
                <div>
                  <div className="detail-item-label"><Phone size={12} style={{ verticalAlign: -1 }} /> Contact</div>
                  <div className="detail-item-value">{event.coordinator_contact}</div>
                </div>
                <div>
                  <div className="detail-item-label">Registration Window</div>
                  <div className="detail-item-value">
                    {formatDate(event.registration_start_date)} – {formatDate(event.registration_end_date)}
                  </div>
                </div>
                <div>
                  <div className="detail-item-label">Registration Fee</div>
                  <div className="detail-item-value">{formatFee(event.registration_fee)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Event Registration</h3>
              {event.requires_approval && <span className="badge badge-warning">Approval Required</span>}
            </div>
            <div className="card-body">
              {isStaff ? (
                <div className="stack-16">
                  <div className="alert alert-info">
                    You are signed in as {user.role}. Use the Admin Portal to manage this event and participants.
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigate(`/admin/events/${event.id}`)}
                  >
                    Manage Event in Admin Portal
                  </button>
                </div>
              ) : hasActiveReg ? (
                <div className="stack-16">
                  <div className={`alert ${myReg.status === 'Approved' ? 'alert-success' : myReg.status === 'Rejected' ? 'alert-error' : 'alert-warning'}`}>
                    <div>
                      <strong>Registration Status: {myReg.status}</strong>
                      <div style={{ marginTop: 3 }}>
                        {myReg.status === 'Approved' && 'Your registration is confirmed for this event.'}
                        {myReg.status === 'Pending' && 'Your registration is awaiting administrator approval.'}
                        {myReg.status === 'Rejected' && 'Your registration was rejected. Contact the event coordinator for details.'}
                      </div>
                    </div>
                  </div>
                  <div className="detail-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                    <div>
                      <div className="detail-item-label">PRN / Student ID</div>
                      <div className="detail-item-value">{myReg.prn}</div>
                    </div>
                    <div>
                      <div className="detail-item-label">Attendance</div>
                      <div className="detail-item-value"><StatusBadge status={myReg.attendance_status} /></div>
                    </div>
                  </div>
                  {myReg.status !== 'Rejected' && event.allow_cancellation && event.event_status !== 'Completed' && event.event_status !== 'Cancelled' && (
                    <button
                      type="button"
                      className="btn btn-danger-outline"
                      onClick={() => setConfirmCancel(true)}
                    >
                      Cancel My Registration
                    </button>
                  )}
                </div>
              ) : !event.can_register ? (
                <div className="alert alert-warning">
                  <div>
                    <strong>Registration Unavailable</strong>
                    <div style={{ marginTop: 3 }}>
                      {event.event_status === 'Completed' || event.event_status === 'Cancelled'
                        ? `This event is ${event.event_status.toLowerCase()}.`
                        : event.registration_status !== 'Open'
                        ? 'Registration is currently closed by the organizer.'
                        : event.available_seats <= 0
                        ? 'All seats for this event are currently full.'
                        : 'Registration is outside the active registration date window.'}
                    </div>
                  </div>
                </div>
              ) : !user ? (
                <div className="stack-16">
                  <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                    Please sign in with your student account (or create one in a minute) to register for this event and track your status.
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Link to="/login" state={{ from: { pathname: `/events/${event.id}` } }} className="btn btn-primary">
                      Sign In to Register
                    </Link>
                    <Link to="/register" className="btn btn-secondary">
                      Create Student Account
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="stack-16" noValidate>
                  {submitError && <ErrorAlert message={submitError} />}

                  <div className="form-group">
                    <label className="form-label">Student Full Name <span className="req">*</span></label>
                    <input
                      type="text"
                      className={`form-input ${fieldErrors.student_name ? 'invalid' : ''}`}
                      value={form.student_name}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, student_name: e.target.value }))
                        setFieldErrors((p) => ({ ...p, student_name: undefined }))
                      }}
                    />
                    {fieldErrors.student_name && <span className="form-error">{fieldErrors.student_name}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">PRN / Student ID <span className="req">*</span></label>
                    <input
                      type="text"
                      className={`form-input ${fieldErrors.prn ? 'invalid' : ''}`}
                      value={form.prn}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, prn: e.target.value }))
                        setFieldErrors((p) => ({ ...p, prn: undefined }))
                      }}
                    />
                    {fieldErrors.prn && <span className="form-error">{fieldErrors.prn}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">College Email <span className="req">*</span></label>
                    <input
                      type="email"
                      className={`form-input ${fieldErrors.student_email ? 'invalid' : ''}`}
                      value={form.student_email}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, student_email: e.target.value }))
                        setFieldErrors((p) => ({ ...p, student_email: undefined }))
                      }}
                    />
                    {fieldErrors.student_email && <span className="form-error">{fieldErrors.student_email}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Department <span className="req">*</span></label>
                    <input
                      type="text"
                      list="reg-dept-options"
                      className={`form-input ${fieldErrors.department ? 'invalid' : ''}`}
                      value={form.department}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, department: e.target.value }))
                        setFieldErrors((p) => ({ ...p, department: undefined }))
                      }}
                    />
                    <datalist id="reg-dept-options">
                      {config.departments.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                    {fieldErrors.department && <span className="form-error">{fieldErrors.department}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Academic Year / Class <span className="req">*</span></label>
                    <input
                      type="text"
                      list="reg-year-options"
                      className={`form-input ${fieldErrors.academic_year ? 'invalid' : ''}`}
                      value={form.academic_year}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, academic_year: e.target.value }))
                        setFieldErrors((p) => ({ ...p, academic_year: undefined }))
                      }}
                    />
                    <datalist id="reg-year-options">
                      {config.academic_years.map((y) => (
                        <option key={y} value={y} />
                      ))}
                    </datalist>
                    {fieldErrors.academic_year && <span className="form-error">{fieldErrors.academic_year}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Contact Number <span className="req">*</span></label>
                    <input
                      type="tel"
                      className={`form-input ${fieldErrors.contact_number ? 'invalid' : ''}`}
                      value={form.contact_number}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, contact_number: e.target.value }))
                        setFieldErrors((p) => ({ ...p, contact_number: undefined }))
                      }}
                    />
                    {fieldErrors.contact_number && <span className="form-error">{fieldErrors.contact_number}</span>}
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
                    {submitting ? 'Submitting Registration...' : 'Register Now'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmCancel}
        title="Cancel Registration"
        message={`Are you sure you want to cancel your registration for "${event?.title}"?`}
        confirmLabel="Cancel Registration"
        loading={cancelling}
        onConfirm={handleCancelRegistration}
        onCancel={() => setConfirmCancel(false)}
      />
    </StudentLayout>
  )
}
