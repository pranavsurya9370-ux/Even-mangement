import { useState } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Users,
  CheckSquare,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  UserCheck,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { getInitials } from '../utils/formatters'

const PAGE_TITLES = [
  { prefix: '/admin/dashboard', title: 'Dashboard' },
  { prefix: '/admin/events/new', title: 'Create Event' },
  { prefix: '/admin/events/', title: 'Event Management' },
  { prefix: '/admin/events', title: 'Events' },
  { prefix: '/admin/registrations', title: 'Registrations' },
  { prefix: '/admin/participants', title: 'Participants' },
  { prefix: '/admin/attendance', title: 'Attendance' },
  { prefix: '/admin/coordinators', title: 'Event Coordinators' },
  { prefix: '/admin/reports', title: 'Reports & History' },
  { prefix: '/admin/settings', title: 'Settings' },
]

export default function AdminLayout({ children, titleOverride }) {
  const { user, logout } = useAuth()
  const { config } = useConfig()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const matched = PAGE_TITLES.find((p) => location.pathname.startsWith(p.prefix))
  const pageTitle = titleOverride || matched?.title || 'Admin Portal'

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const navItems = [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/events', label: 'Events', icon: CalendarDays },
    { to: '/admin/registrations', label: 'Registrations', icon: ClipboardList },
    { to: '/admin/participants', label: 'Participants', icon: Users },
    { to: '/admin/attendance', label: 'Attendance', icon: CheckSquare },
    { to: '/admin/coordinators', label: 'Coordinators', icon: UserCheck },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">EM</div>
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-title">{config.app_name}</div>
            <div className="sidebar-brand-sub">{config.institution_name}</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main Navigation">
          <div className="sidebar-section-label">Administration</div>
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}

          <div className="sidebar-section-label" style={{ marginTop: 10 }}>Portal</div>
          <NavLink
            to="/events"
            className="sidebar-link"
            onClick={() => setSidebarOpen(false)}
          >
            <ExternalLink size={17} />
            <span>Student Event View</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-link" onClick={handleLogout}>
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <div className="user-chip">
              <div className="user-avatar">{getInitials(user?.full_name)}</div>
              <div className="user-meta">
                <div className="user-name">{user?.full_name}</div>
                <div className="user-role">{user?.role === 'admin' ? 'Administrator' : 'Event Coordinator'}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}
