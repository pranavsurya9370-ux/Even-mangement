import { NavLink, Link, useNavigate } from 'react-router-dom'
import { LogOut, LayoutDashboard } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'

export default function StudentLayout({ children }) {
  const { user, isStaff, logout } = useAuth()
  const { config } = useConfig()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--color-bg)' }}>
      <header className="student-header">
        <div className="student-header-inner">
          <Link to="/events" className="student-brand">
            <div className="student-brand-mark">EM</div>
            <div style={{ lineHeight: 1.2 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{config.app_name}</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{config.institution_name}</div>
            </div>
          </Link>

          <nav className="student-nav" aria-label="Student Navigation">
            <NavLink
              to="/events"
              end
              className={({ isActive }) => `student-nav-link ${isActive ? 'active' : ''}`}
            >
              Events
            </NavLink>
            {user && !isStaff && (
              <NavLink
                to="/my-registrations"
                className={({ isActive }) => `student-nav-link ${isActive ? 'active' : ''}`}
              >
                My Registrations
              </NavLink>
            )}
            {isStaff && (
              <Link to="/admin/dashboard" className="btn btn-secondary btn-sm" style={{ marginLeft: 4 }}>
                <LayoutDashboard size={14} />
                Admin Portal
              </Link>
            )}
            {user ? (
              <>
                <span
                  style={{
                    fontSize: 12.5,
                    color: 'var(--color-text-secondary)',
                    paddingLeft: 10,
                    marginLeft: 4,
                    borderLeft: '1px solid var(--color-border)',
                  }}
                >
                  {user.full_name}
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  <LogOut size={14} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm" style={{ marginLeft: 6 }}>
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Student Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="student-container" style={{ flex: 1, width: '100%' }}>
        {children}
      </main>

      <footer className="student-footer">
        {config.institution_name} &middot; {config.app_name}
      </footer>
    </div>
  )
}
