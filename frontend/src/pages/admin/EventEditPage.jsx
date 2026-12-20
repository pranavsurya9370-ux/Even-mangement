import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import EventForm from '../../components/EventForm'
import { ErrorAlert, LoadingState } from '../../components/States'
import { useToast } from '../../context/ToastContext'
import { apiRequest } from '../../services/api'

export default function EventEditPage() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const loadEvent = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest(`/events/${eventId}`)
      setEvent(res.event)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadEvent()
  }, [loadEvent])

  const handleSubmit = async (formData) => {
    setSaving(true)
    try {
      await apiRequest(`/events/${eventId}`, {
        method: 'PUT',
        body: formData,
        isFormData: true,
      })
      showToast('Event updated successfully.', 'success')
      navigate(`/admin/events/${eventId}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout titleOverride="Edit Event">
      <div style={{ marginBottom: 14 }}>
        <Link to={`/admin/events/${eventId}`} className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} /> Back to Event Details
        </Link>
      </div>

      {loading ? (
        <div className="card"><LoadingState message="Loading event..." /></div>
      ) : error ? (
        <ErrorAlert message={error} onRetry={loadEvent} />
      ) : (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Edit Event: {event.title}</h3>
          </div>
          <div className="card-body">
            <EventForm
              initialData={event}
              submitLabel="Save Changes"
              onSubmit={handleSubmit}
              onCancel={() => navigate(`/admin/events/${eventId}`)}
              loading={saving}
            />
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
