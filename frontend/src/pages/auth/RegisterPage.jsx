import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useConfig } from '../../context/ConfigContext'
import { ErrorAlert } from '../../components/States'

export default function RegisterPage() {
  const { registerStudent } = useAuth()
  const { config } = useConfig()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    prn: '',
    email: '',
    department: '',
    academic_year: '',
    contact_number: '',
    password: '',
    confirm_password: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }))
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    const errs = {}
    if (!form.full_name.trim()) errs.full_name = 'Full name is required.'
    if (!form.prn.trim()) errs.prn = 'PRN / Student ID is required.'
    if (!form.email.trim()) errs.email = 'College email is required.'
    if (!form.department.trim()) errs.department = 'Department is required.'
    if (!form.academic_year.trim()) errs.academic_year = 'Academic year / class is required.'
    if (!form.contact_number.trim()) errs.contact_number = 'Contact number is required.'
    if (form.password.length < 6) errs.password = 'Password must be at least 6 characters.'
    if (form.password !== form.confirm_password) errs.confirm_password = 'Passwords do not match.'

    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }

    setSubmitting(true)
    try {
      await registerStudent({
        full_name: form.full_name.trim(),
        prn: form.prn.trim(),
        email: form.email.trim(),
        department: form.department.trim(),
        academic_year: form.academic_year.trim(),
        contact_number: form.contact_number.trim(),
        password: form.password,
      })
      navigate('/events', { replace: true })
    } catch (err) {
      setFormError(err.message || 'Could not create account.')
      if (err.fields) setErrors(err.fields)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card auth-card-wide">
        <div className="auth-brand">
          <div className="student-brand-mark">EM</div>
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-navy)' }}>{config.app_name}</div>
            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{config.institution_name}</div>
          </div>
        </div>

        <h1 className="auth-title">Student Account Registration</h1>
        <p className="auth-subtitle">Register once to enroll in events, track approval status, and view history.</p>

        {formError && (
          <div style={{ marginBottom: 14 }}>
            <ErrorAlert message={formError} />
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Student Full Name <span className="req">*</span></label>
              <input
                type="text"
                className={`form-input ${errors.full_name ? 'invalid' : ''}`}
                value={form.full_name}
                onChange={(e) => update('full_name', e.target.value)}
              />
              {errors.full_name && <span className="form-error">{errors.full_name}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">PRN / Student ID <span className="req">*</span></label>
              <input
                type="text"
                className={`form-input ${errors.prn ? 'invalid' : ''}`}
                value={form.prn}
                onChange={(e) => update('prn', e.target.value)}
              />
              {errors.prn && <span className="form-error">{errors.prn}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">College Email <span className="req">*</span></label>
              <input
                type="email"
                className={`form-input ${errors.email ? 'invalid' : ''}`}
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Contact Number <span className="req">*</span></label>
              <input
                type="tel"
                className={`form-input ${errors.contact_number ? 'invalid' : ''}`}
                value={form.contact_number}
                onChange={(e) => update('contact_number', e.target.value)}
              />
              {errors.contact_number && <span className="form-error">{errors.contact_number}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Department <span className="req">*</span></label>
              <input
                type="text"
                list="dept-options"
                className={`form-input ${errors.department ? 'invalid' : ''}`}
                value={form.department}
                onChange={(e) => update('department', e.target.value)}
                placeholder="Select or enter department"
              />
              <datalist id="dept-options">
                {config.departments.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
              {errors.department && <span className="form-error">{errors.department}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Academic Year / Class <span className="req">*</span></label>
              <input
                type="text"
                list="year-options"
                className={`form-input ${errors.academic_year ? 'invalid' : ''}`}
                value={form.academic_year}
                onChange={(e) => update('academic_year', e.target.value)}
                placeholder="e.g., Third Year (TE)"
              />
              <datalist id="year-options">
                {config.academic_years.map((y) => (
                  <option key={y} value={y} />
                ))}
              </datalist>
              {errors.academic_year && <span className="form-error">{errors.academic_year}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Password <span className="req">*</span></label>
              <input
                type="password"
                className={`form-input ${errors.password ? 'invalid' : ''}`}
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="Minimum 6 characters"
              />
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password <span className="req">*</span></label>
              <input
                type="password"
                className={`form-input ${errors.confirm_password ? 'invalid' : ''}`}
                value={form.confirm_password}
                onChange={(e) => update('confirm_password', e.target.value)}
              />
              {errors.confirm_password && <span className="form-error">{errors.confirm_password}</span>}
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '9px 14px', marginTop: 18 }}
            disabled={submitting}
          >
            {submitting ? 'Creating Account...' : 'Create Student Account'}
          </button>
        </form>

        <div className="auth-footer-link">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  )
}
