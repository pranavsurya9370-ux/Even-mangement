import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useConfig } from '../../context/ConfigContext'
import { ErrorAlert } from '../../components/States'

export default function LoginPage() {
  const { login, needsAdminSetup } = useAuth()
  const { config } = useConfig()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter both email and password.')
      return
    }
    setSubmitting(true)
    try {
      const user = await login(email.trim(), password)
      const from = location.state?.from?.pathname
      if (user.role === 'admin' || user.role === 'coordinator') {
        navigate(from && from.startsWith('/admin') ? from : '/admin/dashboard', { replace: true })
      } else {
        navigate(from && !from.startsWith('/admin') ? from : '/events', { replace: true })
      }
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="student-brand-mark">EM</div>
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-navy)' }}>{config.app_name}</div>
            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{config.institution_name}</div>
          </div>
        </div>

        <h1 className="auth-title">Sign In</h1>
        <p className="auth-subtitle">Access the administrator portal or your student event account.</p>

        {needsAdminSetup && (
          <div className="alert alert-info" style={{ marginBottom: 14 }}>
            <div>
              No administrator account exists yet.{' '}
              <Link to="/setup" style={{ fontWeight: 600 }}>Complete initial admin setup</Link>
            </div>
          </div>
        )}

        {error && (
          <div style={{ marginBottom: 14 }}>
            <ErrorAlert message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-16">
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '9px 14px' }} disabled={submitting}>
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer-link">
          New student? <Link to="/register">Create a student account</Link>
          <div style={{ marginTop: 6 }}>
            <Link to="/events">Browse upcoming events</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
