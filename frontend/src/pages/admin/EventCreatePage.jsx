import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import EventForm from '../../components/EventForm'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'

export default function EventCreatePage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (formData) => {
    setSaving(true)
    try {
      const res = await apiRequest('/events', {
        method: 'POST',
        body: formData,
        isFormData: true,
      })
      showToast('Event created successfully.', 'success')
      navigate(`/admin/events/${res.event.id}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout titleOverride="Create Event">
      <div style={{ marginBottom: 14 }}>
        <Link to="/admin/events" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} /> Back to Events
        </Link>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">New Event Details</h3>
        </div>
        <div className="card-body">
          <EventForm
            submitLabel="Create Event"
            onSubmit={handleSubmit}
            onCancel={() => navigate('/admin/events')}
            loading={saving}
          />
        </div>
      </div>
    </AdminLayout>
  )
}
