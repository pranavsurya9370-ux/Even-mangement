import { useEffect, useState } from 'react'
import { useConfig } from '../context/ConfigContext'
import { apiRequest, resolvePosterUrl } from '../services/api'
import { ErrorAlert } from './States'

const EMPTY_FORM = {
  title: '',
  description: '',
  category: '',
  event_date: '',
  start_time: '10:00',
  end_time: '12:00',
  venue: '',
  organizer: '',
  coordinator_id: '',
  coordinator_name: '',
  coordinator_contact: '',
  max_capacity: '60',
  registration_start_date: '',
  registration_end_date: '',
  registration_fee: '0',
  registration_status: 'Open',
  event_status: 'Upcoming',
  requires_approval: false,
  allow_cancellation: true,
  certificate_requires_attendance: true,
}

export default function EventForm({ initialData, submitLabel = 'Save Event', onSubmit, onCancel, loading }) {
  const { config } = useConfig()
  const [form, setForm] = useState(EMPTY_FORM)
  const [coordinators, setCoordinators] = useState([])
  const [posterFile, setPosterFile] = useState(null)
  const [removePoster, setRemovePoster] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (initialData) {
      setForm({
        title: initialData.title || '',
        description: initialData.description || '',
        category: initialData.category || '',
        event_date: initialData.event_date || '',
        start_time: initialData.start_time || '10:00',
        end_time: initialData.end_time || '12:00',
        venue: initialData.venue || '',
        organizer: initialData.organizer || '',
        coordinator_id: initialData.coordinator_id ? String(initialData.coordinator_id) : '',
        coordinator_name: initialData.coordinator_name || '',
        coordinator_contact: initialData.coordinator_contact || '',
        max_capacity: String(initialData.max_capacity ?? ''),
        registration_start_date: initialData.registration_start_date || '',
        registration_end_date: initialData.registration_end_date || '',
        registration_fee: String(initialData.registration_fee ?? 0),
        registration_status: initialData.registration_status || 'Open',
        event_status: initialData.event_status || 'Upcoming',
        requires_approval: Boolean(initialData.requires_approval),
        allow_cancellation: initialData.allow_cancellation !== false,
        certificate_requires_attendance: initialData.certificate_requires_attendance !== false,
      })
    }
  }, [initialData])

  useEffect(() => {
    apiRequest('/coordinators')
      .then((res) => setCoordinators(res.coordinators || []))
      .catch(() => {})
  }, [])

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
  }

  const handleCoordinatorSelect = (coordId) => {
    updateField('coordinator_id', coordId)
    if (!coordId) return
    const selected = coordinators.find((c) => String(c.id) === String(coordId))
    if (selected) {
      setForm((prev) => ({
        ...prev,
        coordinator_id: coordId,
        coordinator_name: selected.full_name,
        coordinator_contact: `${selected.contact_number} (${selected.email})`,
      }))
    }
  }

  const validate = () => {
    const errs = {}
    if (!form.title.trim()) errs.title = 'Event name is required.'
    if (!form.description.trim()) errs.description = 'Event description is required.'
    if (!form.category.trim()) errs.category = 'Event category is required.'
    if (!form.event_date) errs.event_date = 'Event date is required.'
    if (!form.start_time) errs.start_time = 'Start time is required.'
    if (!form.end_time) errs.end_time = 'End time is required.'
    else if (form.start_time && form.end_time <= form.start_time) {
      errs.end_time = 'End time must be later than start time.'
    }
    if (!form.venue.trim()) errs.venue = 'Venue / location is required.'
    if (!form.organizer.trim()) errs.organizer = 'Event organizer is required.'
    if (!form.coordinator_name.trim()) errs.coordinator_name = 'Coordinator name is required.'
    if (!form.coordinator_contact.trim()) errs.coordinator_contact = 'Coordinator contact is required.'

    const cap = Number(form.max_capacity)
    if (!Number.isInteger(cap) || cap < 1) errs.max_capacity = 'Enter a valid capacity of at least 1.'
    if (!form.registration_start_date) errs.registration_start_date = 'Registration start date is required.'
    if (!form.registration_end_date) errs.registration_end_date = 'Registration end date is required.'
    else if (form.registration_start_date && form.registration_end_date < form.registration_start_date) {
      errs.registration_end_date = 'Registration end date cannot be before start date.'
    }

    const fee = Number(form.registration_fee || 0)
    if (Number.isNaN(fee) || fee < 0) errs.registration_fee = 'Fee cannot be negative.'

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!validate()) {
      setFormError('Please correct the highlighted fields below.')
      return
    }

    const fd = new FormData()
    Object.entries(form).forEach(([key, val]) => {
      fd.append(key, String(val))
    })
    if (posterFile) {
      fd.append('poster', posterFile)
    }
    if (removePoster) {
      fd.append('remove_poster', 'true')
    }

    try {
      await onSubmit(fd)
    } catch (err) {
      setFormError(err.message || 'Unable to save event.')
      if (err.fields && Object.keys(err.fields).length > 0) {
        setErrors(err.fields)
      }
    }
  }

  const existingPosterUrl = !removePoster && initialData?.poster_url ? resolvePosterUrl(initialData.poster_url) : null

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={formError} />
        </div>
      )}

      <div className="form-section-title">Basic Event Information</div>
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Event Name <span className="req">*</span></label>
          <input
            type="text"
            className={`form-input ${errors.title ? 'invalid' : ''}`}
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="e.g., Annual Coding Competition"
          />
          {errors.title && <span className="form-error">{errors.title}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Event Category <span className="req">*</span></label>
          <input
            type="text"
            list="category-options"
            className={`form-input ${errors.category ? 'invalid' : ''}`}
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
            placeholder="Select or type category"
          />
          <datalist id="category-options">
            {config.categories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
          {errors.category && <span className="form-error">{errors.category}</span>}
          {config.categories.length === 0 && (
            <span className="form-hint">Tip: You can manage preset categories in Settings.</span>
          )}
        </div>

        <div className="form-group form-full">
          <label className="form-label">Event Description <span className="req">*</span></label>
          <textarea
            className={`form-textarea ${errors.description ? 'invalid' : ''}`}
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Provide event overview, objectives, agenda, and participant instructions..."
          />
          {errors.description && <span className="form-error">{errors.description}</span>}
        </div>
      </div>

      <div className="form-section-title">Schedule &amp; Venue</div>
      <div className="form-grid-3">
        <div className="form-group">
          <label className="form-label">Event Date <span className="req">*</span></label>
          <input
            type="date"
            className={`form-input ${errors.event_date ? 'invalid' : ''}`}
            value={form.event_date}
            onChange={(e) => updateField('event_date', e.target.value)}
          />
          {errors.event_date && <span className="form-error">{errors.event_date}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Start Time <span className="req">*</span></label>
          <input
            type="time"
            className={`form-input ${errors.start_time ? 'invalid' : ''}`}
            value={form.start_time}
            onChange={(e) => updateField('start_time', e.target.value)}
          />
          {errors.start_time && <span className="form-error">{errors.start_time}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">End Time <span className="req">*</span></label>
          <input
            type="time"
            className={`form-input ${errors.end_time ? 'invalid' : ''}`}
            value={form.end_time}
            onChange={(e) => updateField('end_time', e.target.value)}
          />
          {errors.end_time && <span className="form-error">{errors.end_time}</span>}
        </div>

        <div className="form-group form-full">
          <label className="form-label">Venue / Location <span className="req">*</span></label>
          <input
            type="text"
            className={`form-input ${errors.venue ? 'invalid' : ''}`}
            value={form.venue}
            onChange={(e) => updateField('venue', e.target.value)}
            placeholder="e.g., Main Auditorium, Block B"
          />
          {errors.venue && <span className="form-error">{errors.venue}</span>}
        </div>
      </div>

      <div className="form-section-title">Organizer &amp; Coordinator Details</div>
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Event Organizer <span className="req">*</span></label>
          <input
            type="text"
            className={`form-input ${errors.organizer ? 'invalid' : ''}`}
            value={form.organizer}
            onChange={(e) => updateField('organizer', e.target.value)}
            placeholder="Department, committee, or cell"
          />
          {errors.organizer && <span className="form-error">{errors.organizer}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Assign Saved Coordinator (Optional)</label>
          <select
            className="form-select"
            value={form.coordinator_id}
            onChange={(e) => handleCoordinatorSelect(e.target.value)}
          >
            <option value="">-- Enter manually or select --</option>
            {coordinators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} {c.department ? `(${c.department})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Coordinator Name <span className="req">*</span></label>
          <input
            type="text"
            className={`form-input ${errors.coordinator_name ? 'invalid' : ''}`}
            value={form.coordinator_name}
            onChange={(e) => updateField('coordinator_name', e.target.value)}
          />
          {errors.coordinator_name && <span className="form-error">{errors.coordinator_name}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Coordinator Contact <span className="req">*</span></label>
          <input
            type="text"
            className={`form-input ${errors.coordinator_contact ? 'invalid' : ''}`}
            value={form.coordinator_contact}
            onChange={(e) => updateField('coordinator_contact', e.target.value)}
            placeholder="Phone number and/or email"
          />
          {errors.coordinator_contact && <span className="form-error">{errors.coordinator_contact}</span>}
        </div>
      </div>

      <div className="form-section-title">Registration &amp; Status Settings</div>
      <div className="form-grid-3">
        <div className="form-group">
          <label className="form-label">Maximum Participant Capacity <span className="req">*</span></label>
          <input
            type="number"
            min="1"
            className={`form-input ${errors.max_capacity ? 'invalid' : ''}`}
            value={form.max_capacity}
            onChange={(e) => updateField('max_capacity', e.target.value)}
          />
          {errors.max_capacity && <span className="form-error">{errors.max_capacity}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Registration Start Date <span className="req">*</span></label>
          <input
            type="date"
            className={`form-input ${errors.registration_start_date ? 'invalid' : ''}`}
            value={form.registration_start_date}
            onChange={(e) => updateField('registration_start_date', e.target.value)}
          />
          {errors.registration_start_date && <span className="form-error">{errors.registration_start_date}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Registration End Date <span className="req">*</span></label>
          <input
            type="date"
            className={`form-input ${errors.registration_end_date ? 'invalid' : ''}`}
            value={form.registration_end_date}
            onChange={(e) => updateField('registration_end_date', e.target.value)}
          />
          {errors.registration_end_date && <span className="form-error">{errors.registration_end_date}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Registration Fee (₹, optional)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            className={`form-input ${errors.registration_fee ? 'invalid' : ''}`}
            value={form.registration_fee}
            onChange={(e) => updateField('registration_fee', e.target.value)}
          />
          <span className="form-hint">Enter 0 for free events.</span>
          {errors.registration_fee && <span className="form-error">{errors.registration_fee}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Registration Status</label>
          <select
            className="form-select"
            value={form.registration_status}
            onChange={(e) => updateField('registration_status', e.target.value)}
          >
            <option value="Open">Open</option>
            <option value="Closed">Closed</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Event Status</label>
          <select
            className="form-select"
            value={form.event_status}
            onChange={(e) => updateField('event_status', e.target.value)}
          >
            <option value="Upcoming">Upcoming</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="stack-16" style={{ marginTop: 14 }}>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={form.requires_approval}
            onChange={(e) => updateField('requires_approval', e.target.checked)}
          />
          Require admin approval for student registrations (otherwise auto-approved)
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={form.allow_cancellation}
            onChange={(e) => updateField('allow_cancellation', e.target.checked)}
          />
          Allow students to cancel their registration
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={form.certificate_requires_attendance}
            onChange={(e) => updateField('certificate_requires_attendance', e.target.checked)}
          />
          Require &ldquo;Present&rdquo; attendance for Certificate Automation eligibility
        </label>
      </div>

      <div className="form-section-title">Event Poster / Image (Optional)</div>
      <div className="form-group">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={`form-input ${errors.poster ? 'invalid' : ''}`}
          onChange={(e) => {
            setPosterFile(e.target.files?.[0] || null)
            setRemovePoster(false)
          }}
        />
        <span className="form-hint">Supported formats: PNG, JPG, JPEG, WEBP (max 5 MB).</span>
        {errors.poster && <span className="form-error">{errors.poster}</span>}
        {existingPosterUrl && (
          <div style={{ marginTop: 10 }}>
            <img src={existingPosterUrl} alt="Current event poster" className="poster-preview" style={{ maxWidth: 320 }} />
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={() => setRemovePoster(true)}
              >
                Remove Current Poster
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  )
}
