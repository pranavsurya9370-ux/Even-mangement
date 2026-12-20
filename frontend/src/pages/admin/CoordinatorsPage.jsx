import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import ConfirmModal from '../../components/ConfirmModal'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useAuth } from '../../context/AuthContext'
import { useConfig } from '../../context/ConfigContext'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'

const EMPTY = {
  full_name: '',
  email: '',
  contact_number: '',
  department: '',
  designation: '',
  create_login: false,
  portal_password: '',
}

export default function CoordinatorsPage() {
  const { isAdmin } = useAuth()
  const { config } = useConfig()
  const { showToast } = useToast()

  const [coordinators, setCoordinators] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [assignEventId, setAssignEventId] = useState('')
  const [assignCoordId, setAssignCoordId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [cRes, eRes] = await Promise.all([
        apiRequest('/coordinators'),
        apiRequest('/events'),
      ])
      setCoordinators(cRes.coordinators || [])
      setEvents(eRes.events || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreate = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await apiRequest('/coordinators', { method: 'POST', body: form })
      showToast('Coordinator added successfully.', 'success')
      setForm(EMPTY)
      setShowForm(false)
      await loadData()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAssign = async (e) => {
    e.preventDefault()
    if (!assignEventId || !assignCoordId) return
    try {
      await apiRequest('/coordinators/assign', {
        method: 'POST',
        body: { event_id: Number(assignEventId), coordinator_id: Number(assignCoordId) },
      })
      showToast('Coordinator assigned to event.', 'success')
      setAssignEventId('')
      setAssignCoordId('')
      await loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await apiRequest(`/coordinators/${deleteTarget.id}`, { method: 'DELETE' })
      showToast('Coordinator removed.', 'success')
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <AdminLayout titleOverride="Event Coordinators">
      <div className="page-header">
        <div>
          <h2>Event Coordinators</h2>
          <p className="page-subtitle">Add coordinators, optionally grant portal logins, and assign them to events.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>
          <Plus size={15} /> {showForm ? 'Close Form' : 'Add Coordinator'}
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadData} />
        </div>
      )}

      {showForm && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-header"><h3 className="card-title">New Coordinator</h3></div>
          <div className="card-body">
            <form onSubmit={handleCreate}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Full Name <span className="req">*</span></label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address <span className="req">*</span></label>
                  <input
                    type="email"
                    className="form-input"
                    required
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Number <span className="req">*</span></label>
                  <input
                    type="tel"
                    className="form-input"
                    required
                    value={form.contact_number}
                    onChange={(e) => setForm((p) => ({ ...p, contact_number: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <input
                    type="text"
                    list="coord-dept-options"
                    className="form-input"
                    value={form.department}
                    onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  />
                  <datalist id="coord-dept-options">
                    {config.departments.map((d) => <option key={d} value={d} />)}
                  </datalist>
                </div>
                <div className="form-group">
                  <label className="form-label">Designation</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.designation}
                    onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                    placeholder="e.g., Assistant Professor"
                  />
                </div>
              </div>

              <div style={{ marginTop: 14 }}>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.create_login}
                    onChange={(e) => setForm((p) => ({ ...p, create_login: e.target.checked }))}
                  />
                  Also create a Coordinator portal login account
                </label>
              </div>

              {form.create_login && (
                <div className="form-group" style={{ maxWidth: 320, marginTop: 10 }}>
                  <label className="form-label">Portal Password (min 6 chars) <span className="req">*</span></label>
                  <input
                    type="password"
                    className="form-input"
                    required
                    value={form.portal_password}
                    onChange={(e) => setForm((p) => ({ ...p, portal_password: e.target.value }))}
                  />
                </div>
              )}

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Coordinator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header"><h3 className="card-title">Assign Coordinator to Event</h3></div>
        <div className="card-body">
          <form onSubmit={handleAssign} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
            <div className="form-group" style={{ minWidth: 220, flex: 1 }}>
              <label className="form-label">Event</label>
              <select className="form-select" value={assignEventId} onChange={(e) => setAssignEventId(e.target.value)} required>
                <option value="">Select event...</option>
                {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ minWidth: 220, flex: 1 }}>
              <label className="form-label">Coordinator</label>
              <select className="form-select" value={assignCoordId} onChange={(e) => setAssignCoordId(e.target.value)} required>
                <option value="">Select coordinator...</option>
                {coordinators.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Assign</button>
          </form>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <LoadingState message="Loading coordinators..." />
        ) : coordinators.length === 0 ? (
          <EmptyState title="No coordinators added" description="Add faculty or student coordinators to assign them to events." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Contact</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Events</th>
                  <th>Portal Login</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {coordinators.map((c) => (
                  <tr key={c.id}>
                    <td className="cell-primary">{c.full_name}</td>
                    <td>{c.email}</td>
                    <td>{c.contact_number}</td>
                    <td>{c.department || '—'}</td>
                    <td>{c.designation || '—'}</td>
                    <td>{c.events_count}</td>
                    <td>
                      <span className={`badge ${c.user_id ? 'badge-success' : 'badge-neutral'}`}>
                        {c.user_id ? 'Enabled' : 'Contact Only'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setDeleteTarget(c)}
                        >
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Coordinator"
        message={`Remove "${deleteTarget?.full_name}" from the coordinators directory? Existing event records will keep their saved coordinator name/contact.`}
        confirmLabel="Remove"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  )
}
