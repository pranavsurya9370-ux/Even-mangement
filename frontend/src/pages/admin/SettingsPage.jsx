import { useCallback, useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import { ErrorAlert, LoadingState } from '../../components/States'
import { useAuth } from '../../context/AuthContext'
import { useConfig } from '../../context/ConfigContext'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'

function EditableChipList({ label, hint, items, onChange, disabled }) {
  const [draft, setDraft] = useState('')

  const addItem = () => {
    const val = draft.trim()
    if (!val) return
    if (items.some((x) => x.toLowerCase() === val.toLowerCase())) {
      setDraft('')
      return
    }
    onChange([...items, val])
    setDraft('')
  }

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          className="form-input"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addItem()
            }
          }}
          placeholder={`Add ${label.toLowerCase()} option...`}
        />
        <button type="button" className="btn btn-secondary" onClick={addItem} disabled={disabled}>
          <Plus size={14} /> Add
        </button>
      </div>
      {hint && <span className="form-hint">{hint}</span>}
      <div className="chip-list">
        {items.length === 0 ? (
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>No preset values configured.</span>
        ) : (
          items.map((item) => (
            <span key={item} className="chip">
              {item}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((x) => x !== item))}
                  aria-label={`Remove ${item}`}
                >
                  <X size={13} />
                </button>
              )}
            </span>
          ))
        )}
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const { isAdmin } = useAuth()
  const { refreshConfig } = useConfig()
  const { showToast } = useToast()

  const [form, setForm] = useState({
    app_name: '',
    institution_name: '',
    departments: [],
    categories: [],
    academic_years: [],
    certificate_api_key_configured: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [savingPw, setSavingPw] = useState(false)

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiRequest('/settings')
      setForm(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await apiRequest('/settings', {
        method: 'PUT',
        body: {
          app_name: form.app_name,
          institution_name: form.institution_name,
          departments: form.departments,
          categories: form.categories,
          academic_years: form.academic_years,
        },
      })
      await refreshConfig()
      showToast('Settings saved successfully.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (pwForm.new_password !== pwForm.confirm_password) {
      showToast('New passwords do not match.', 'error')
      return
    }
    setSavingPw(true)
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: {
          current_password: pwForm.current_password,
          new_password: pwForm.new_password,
        },
      })
      setPwForm({ current_password: '', new_password: '', confirm_password: '' })
      showToast('Password updated.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setSavingPw(false)
    }
  }

  return (
    <AdminLayout titleOverride="Settings">
      <div className="page-header">
        <div>
          <h2>Portal Settings &amp; Integration</h2>
          <p className="page-subtitle">Configure portal branding, dropdown lists, account security, and Certificate Automation API details.</p>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={loadSettings} />
        </div>
      )}

      {loading ? (
        <div className="card"><LoadingState message="Loading settings..." /></div>
      ) : (
        <div className="stack-20">
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Institution &amp; Configurable Lists</h3>
              {!isAdmin && <span className="badge badge-neutral">Read-only for Coordinators</span>}
            </div>
            <div className="card-body">
              <form onSubmit={handleSave} className="stack-16">
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Application Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.app_name}
                      disabled={!isAdmin}
                      onChange={(e) => setForm((p) => ({ ...p, app_name: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Institution / College Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.institution_name}
                      disabled={!isAdmin}
                      onChange={(e) => setForm((p) => ({ ...p, institution_name: e.target.value }))}
                    />
                  </div>
                </div>

                <EditableChipList
                  label="Departments"
                  hint="Suggested departments shown in student registration and event forms."
                  items={form.departments}
                  disabled={!isAdmin}
                  onChange={(items) => setForm((p) => ({ ...p, departments: items }))}
                />

                <EditableChipList
                  label="Event Categories"
                  hint="Suggested categories shown when creating events and filtering."
                  items={form.categories}
                  disabled={!isAdmin}
                  onChange={(items) => setForm((p) => ({ ...p, categories: items }))}
                />

                <EditableChipList
                  label="Academic Years / Classes"
                  hint="Suggested academic years or classes shown on student registration."
                  items={form.academic_years}
                  disabled={!isAdmin}
                  onChange={(items) => setForm((p) => ({ ...p, academic_years: items }))}
                />

                {isAdmin && (
                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'Saving...' : 'Save Settings'}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><h3 className="card-title">Change Password</h3></div>
              <div className="card-body">
                <form onSubmit={handleChangePassword} className="stack-16">
                  <div className="form-group">
                    <label className="form-label">Current Password</label>
                    <input
                      type="password"
                      className="form-input"
                      required
                      value={pwForm.current_password}
                      onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">New Password</label>
                    <input
                      type="password"
                      className="form-input"
                      required
                      minLength={6}
                      value={pwForm.new_password}
                      onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Confirm New Password</label>
                    <input
                      type="password"
                      className="form-input"
                      required
                      value={pwForm.confirm_password}
                      onChange={(e) => setPwForm((p) => ({ ...p, confirm_password: e.target.value }))}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={savingPw}>
                    {savingPw ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Certificate Automation API</h3>
                <span className={`badge ${form.certificate_api_key_configured ? 'badge-success' : 'badge-warning'}`}>
                  {form.certificate_api_key_configured ? 'API Key Set' : 'Staff Auth Only'}
                </span>
              </div>
              <div className="card-body stack-16">
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  External Certificate Automation services can read approved, eligible participant records from these independent REST endpoints:
                </p>
                <div className="code-box">
                  GET /api/certificate/events<br />
                  GET /api/certificate/events/&lt;event_id&gt;/eligible<br />
                  GET /api/certificate/events/&lt;event_id&gt;/export
                </div>
                <p className="form-hint">
                  Configure <code>CERTIFICATE_API_KEY</code> in the backend <code>.env</code> file to enable service-to-service access using the <code>X-API-Key</code> request header.
                  See README.md for complete integration documentation.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
