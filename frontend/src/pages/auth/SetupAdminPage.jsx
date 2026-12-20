import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useConfig } from '../../context/ConfigContext'
import { ErrorAlert } from '../../components/States'

export default function SetupAdminPage() {
  const { setupAdmin, needsAdminSetup } = useAuth()
  const { config } = useConfig()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    department: '',
    contact_number: '',
    password: '',
    confirm_password: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.full_name.trim() || !form.email.trim()) {
      setError('Full name and email are required.')
      return
    }
    if (form.password.length < 8) {
      setError('Administrator password must be at least 8 characters.')
      return
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await setupAdmin({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        department: form.department.trim(),
        contact_number: form.contact_number.trim(),
        password: form.password,
      })
      navigate('/admin/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Setup failed.')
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
            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Initial Administrator Setup</div>
          </div>
        </div>

        <h1 className="auth-title">Create First Administrator</h1>
        <p className="auth-subtitle">
          This one-time screen creates the primary administrator account without hardcoded credentials.
          Once created, this setup page is permanently disabled.
        </p>

        {!needsAdminSetup ? (
          <div className="alert alert-warning">
            <div>
              An administrator account has already been configured.{' '}
              <Link to="/login" style={{ fontWeight: 600 }}>Proceed to Sign In</Link>
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div style={{ marginBottom: 14 }}>
                <ErrorAlert message={error} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="stack-16">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Administrator Full Name <span className="req">*</span></label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.full_name}
                    onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Administrator Email <span className="req">*</span></label>
                  <input
                    type="email"
                    className="form-input"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Department (Optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.department}
                    onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Number (Optional)</label>
                  <input
                    type="tel"
                    className="form-input"
                    value={form.contact_number}
                    onChange={(e) => setForm((p) => ({ ...p, contact_number: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password (min 8 chars) <span className="req">*</span></label>
                  <input
                    type="password"
                    className="form-input"
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm Password <span className="req">*</span></label>
                  <input
                    type="password"
                    className="form-input"
                    value={form.confirm_password}
                    onChange={(e) => setForm((p) => ({ ...p, confirm_password: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Creating Administrator...' : 'Create Administrator Account'}
              </button>
            </form>
          </>
        )}

        <div className="auth-footer-link">
          <Link to="/login">Back to Sign In</Link>
        </div>
      </div>
    </div>
  )
}
