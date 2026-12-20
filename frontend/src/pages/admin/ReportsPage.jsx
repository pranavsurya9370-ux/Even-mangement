import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Download } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import StatusBadge from '../../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiDownload, apiRequest } from '../../services/api'
import { formatDate } from '../../utils/formatters'

export default function ReportsPage() {
  const { showToast } = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/reports')
      setData(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const handleExportReport = async () => {
    try {
      await apiDownload('/reports/export', 'event_management_reports.xlsx')
      showToast('Full report exported to Excel.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleExportCertificate = async (eventId) => {
    try {
      await apiDownload(`/certificate/events/${eventId}/export`, `certificate_eligible_${eventId}.xlsx`)
      showToast('Certificate-eligible participant list exported.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const maxDeptCount = Math.max(1, ...(data?.department_wise || []).map((d) => d.total))

  return (
    <AdminLayout titleOverride="Reports & History">
      <div className="page-header">
        <div>
          <h2>Event Reports &amp; History</h2>
          <p className="page-subtitle">Summary statistics, department-wise participation, attendance totals, and Excel exports.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleExportReport} disabled={!data}>
          <Download size={15} /> Export Full Report Excel
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadReports} />
        </div>
      )}

      {loading ? (
        <div className="card"><LoadingState message="Compiling reports..." /></div>
      ) : !data ? null : (
        <div className="stack-20">
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Events</div>
              <div className="stat-value">{data.summary.total_events}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Completed Events</div>
              <div className="stat-value">{data.summary.completed_events}</div>
            </div>
            <div className="stat-card stat-info">
              <div className="stat-label">Upcoming / Ongoing</div>
              <div className="stat-value">{data.summary.upcoming_events + data.summary.ongoing_events}</div>
            </div>
            <div className="stat-card stat-success">
              <div className="stat-label">Active Participants</div>
              <div className="stat-value">{data.summary.total_participants}</div>
            </div>
            <div className="stat-card stat-success">
              <div className="stat-label">Marked Present</div>
              <div className="stat-value">{data.attendance_summary.present}</div>
            </div>
            <div className="stat-card stat-warning">
              <div className="stat-label">Absent / Unmarked</div>
              <div className="stat-value">{data.attendance_summary.absent} / {data.attendance_summary.not_marked}</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><h3 className="card-title">Department-wise Participation</h3></div>
              <div className="card-body">
                {data.department_wise.length === 0 ? (
                  <EmptyState title="No participation data yet" description="Register students to see department breakdowns." />
                ) : (
                  <div>
                    {data.department_wise.map((d) => (
                      <div key={d.department} className="bar-row">
                        <div className="bar-label" title={d.department}>{d.department}</div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${Math.round((d.total / maxDeptCount) * 100)}%` }}
                          />
                        </div>
                        <div className="bar-value">{d.total}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3 className="card-title">Attendance Summary (Approved)</h3></div>
              <div className="card-body-flush">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Total</th>
                      <th>Approved</th>
                      <th>Present</th>
                      <th>Absent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.department_wise.length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: 24 }}>
                          No department records available.
                        </td>
                      </tr>
                    ) : (
                      data.department_wise.map((d) => (
                        <tr key={d.department}>
                          <td className="cell-primary">{d.department}</td>
                          <td>{d.total}</td>
                          <td>{d.approved}</td>
                          <td>{d.present}</td>
                          <td>{d.absent}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Event-wise Registrations &amp; Certificate Readiness</h3>
            </div>
            <div className="card-body-flush">
              {data.event_wise.length === 0 ? (
                <EmptyState title="No events recorded" description="Create events to track history and reports." />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Name</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Capacity</th>
                        <th>Registered</th>
                        <th>Approved</th>
                        <th>Present</th>
                        <th>Absent</th>
                        <th>Cert. Eligible</th>
                        <th>Export</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.event_wise.map((ev) => (
                        <tr key={ev.id}>
                          <td>
                            <Link to={`/admin/events/${ev.id}`} className="cell-primary">{ev.title}</Link>
                            <div className="cell-sub">{ev.category}</div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>{formatDate(ev.event_date)}</td>
                          <td><StatusBadge status={ev.event_status} /></td>
                          <td>{ev.max_capacity}</td>
                          <td>{ev.registered_count}</td>
                          <td>{ev.approved_count}</td>
                          <td>{ev.present_count}</td>
                          <td>{ev.absent_count}</td>
                          <td>{ev.eligible_for_certificate_count}</td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => apiDownload(`/events/${ev.id}/participants/export`, `participants_${ev.id}.xlsx`)}
                              >
                                <Download size={13} /> List
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleExportCertificate(ev.id)}
                              >
                                <Award size={13} /> Certs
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
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
