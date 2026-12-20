import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, CalendarDays, Users, BarChart3, CheckSquare } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { apiRequest } from '../../services/api'
import { formatDate, formatDateTime } from '../../utils/formatters'

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/dashboard')
      setData(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const stats = data?.stats

  return (
    <AdminLayout titleOverride="Dashboard">
      <div className="page-header">
        <div>
          <h2>Administrative Overview</h2>
          <p className="page-subtitle">Live statistics calculated directly from database records.</p>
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
          <ErrorAlert message={error} onRetry={loadDashboard} />
        </div>
      )}

      {loading ? (
        <div className="card"><LoadingState message="Loading dashboard summary..." /></div>
      ) : (
        <div className="stack-20">
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Events</div>
              <div className="stat-value">{stats.total_events}</div>
            </div>
            <div className="stat-card stat-info">
              <div className="stat-label">Upcoming Events</div>
              <div className="stat-value">{stats.upcoming_events}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Completed Events</div>
              <div className="stat-value">{stats.completed_events}</div>
            </div>
            <div className="stat-card stat-success">
              <div className="stat-label">Total Registrations</div>
              <div className="stat-value">{stats.total_registrations}</div>
              {stats.pending_registrations > 0 && (
                <div className="stat-hint">{stats.pending_registrations} pending approval</div>
              )}
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Students</div>
              <div className="stat-value">{stats.total_students}</div>
            </div>
            <div className="stat-card stat-warning">
              <div className="stat-label">Open for Registration</div>
              <div className="stat-value">{stats.open_for_registration}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Quick Actions</h3>
            </div>
            <div className="card-body">
              <div className="quick-actions">
                <Link to="/admin/events/new" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Create Event
                </Link>
                <Link to="/admin/events" className="btn btn-secondary btn-sm">
                  <CalendarDays size={14} /> Manage Events
                </Link>
                <Link to="/admin/registrations" className="btn btn-secondary btn-sm">
                  <Users size={14} /> Review Registrations
                </Link>
                <Link to="/admin/attendance" className="btn btn-secondary btn-sm">
                  <CheckSquare size={14} /> Mark Attendance
                </Link>
                <Link to="/admin/reports" className="btn btn-secondary btn-sm">
                  <BarChart3 size={14} /> View Reports
                </Link>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Upcoming Events</h3>
                <Link to="/admin/events" style={{ fontSize: 12.5 }}>View all</Link>
              </div>
              <div className="card-body-flush">
                {data.upcoming_events.length === 0 ? (
                  <EmptyState title="No upcoming events" description="Create an event to get started." />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Date</th>
                          <th>Seats</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.upcoming_events.map((ev) => (
                          <tr key={ev.id}>
                            <td>
                              <Link to={`/admin/events/${ev.id}`} className="cell-primary">{ev.title}</Link>
                              <div className="cell-sub">{ev.venue}</div>
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(ev.event_date)}</td>
                            <td>{ev.registered_count}/{ev.max_capacity}</td>
                            <td><StatusBadge status={ev.registration_status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Recently Created Events</h3>
                <Link to="/admin/events" style={{ fontSize: 12.5 }}>Manage</Link>
              </div>
              <div className="card-body-flush">
                {data.recent_events.length === 0 ? (
                  <EmptyState title="No events created yet" description="Events you create will appear here." />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Category</th>
                          <th>Date</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recent_events.map((ev) => (
                          <tr key={ev.id}>
                            <td>
                              <Link to={`/admin/events/${ev.id}`} className="cell-primary">{ev.title}</Link>
                              <div className="cell-sub">{ev.organizer}</div>
                            </td>
                            <td>{ev.category}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(ev.event_date)}</td>
                            <td><StatusBadge status={ev.event_status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Recent Registrations</h3>
              <Link to="/admin/registrations" style={{ fontSize: 12.5 }}>View all</Link>
            </div>
            <div className="card-body-flush">
              {data.recent_registrations.length === 0 ? (
                <EmptyState title="No registrations yet" description="Student event registrations will appear here." />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>PRN</th>
                        <th>Department</th>
                        <th>Event</th>
                        <th>Registered</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_registrations.map((reg) => (
                        <tr key={reg.id}>
                          <td>
                            <div className="cell-primary">{reg.student_name}</div>
                            <div className="cell-sub">{reg.student_email}</div>
                          </td>
                          <td>{reg.prn}</td>
                          <td>{reg.department}</td>
                          <td>
                            <Link to={`/admin/events/${reg.event_id}`}>{reg.event?.title || `Event #${reg.event_id}`}</Link>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(reg.registered_at)}</td>
                          <td><StatusBadge status={reg.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
