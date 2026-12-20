import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, Clock, MapPin, Search, Users } from 'lucide-react'
import StudentLayout from '../../layouts/StudentLayout'
import StatusBadge from '../../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/States'
import { useConfig } from '../../context/ConfigContext'
import { apiRequest, resolvePosterUrl } from '../../services/api'
import { formatDate, formatFee, formatTime } from '../../utils/formatters'

export default function StudentEventsPage() {
  const { config } = useConfig()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('upcoming')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (category) params.set('category', category)
      params.set('sort_by', 'event_date')
      params.set('sort_dir', tab === 'completed' ? 'desc' : 'asc')
      const res = await apiRequest(`/events?${params.toString()}`)
      setEvents(res.events || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [search, category, tab])

  useEffect(() => {
    const timer = setTimeout(fetchEvents, 180)
    return () => clearTimeout(timer)
  }, [fetchEvents])

  const displayed = events.filter((ev) => {
    if (tab === 'upcoming') return ev.event_status === 'Upcoming' || ev.event_status === 'Ongoing'
    if (tab === 'completed') return ev.event_status === 'Completed'
    return true
  })

  const availableCategories = Array.from(
    new Set([...config.categories, ...events.map((e) => e.category).filter(Boolean)])
  ).sort()

  return (
    <StudentLayout>
      <div className="page-header">
        <div>
          <h2>College Events</h2>
          <p className="page-subtitle">Browse upcoming activities, view details, and register online.</p>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setTab('upcoming')}
        >
          Upcoming &amp; Ongoing
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'completed' ? 'active' : ''}`}
          onClick={() => setTab('completed')}
        >
          Completed Events
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'all' ? 'active' : ''}`}
          onClick={() => setTab('all')}
        >
          All Events
        </button>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ borderBottom: 'none', background: 'var(--color-surface)' }}>
          <div className="toolbar-search">
            <Search size={15} />
            <input
              type="text"
              className="form-input"
              placeholder="Search by event name, venue, organizer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorAlert message={error} onRetry={fetchEvents} />
        </div>
      )}

      {loading ? (
        <div className="card">
          <LoadingState message="Loading events..." />
        </div>
      ) : displayed.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No events found"
            description="There are no events matching your current selection."
          />
        </div>
      ) : (
        <div className="events-grid">
          {displayed.map((ev) => {
            const poster = resolvePosterUrl(ev.poster_url)
            return (
              <article key={ev.id} className="event-card">
                {poster ? (
                  <img src={poster} alt={ev.title} className="event-card-poster" />
                ) : (
                  <div className="event-card-poster-placeholder">{ev.category}</div>
                )}

                <div className="event-card-body">
                  <div className="event-card-badges">
                    <StatusBadge status={ev.event_status} />
                    <StatusBadge status={ev.registration_status} label={`Reg: ${ev.registration_status}`} />
                    {ev.my_registration && (
                      <StatusBadge status={ev.my_registration.status} label={`My: ${ev.my_registration.status}`} />
                    )}
                  </div>

                  <h3 className="event-card-title">{ev.title}</h3>

                  <div className="event-meta-list">
                    <div className="event-meta-item">
                      <Calendar size={14} />
                      <span>{formatDate(ev.event_date)}</span>
                    </div>
                    <div className="event-meta-item">
                      <Clock size={14} />
                      <span>{formatTime(ev.start_time)} – {formatTime(ev.end_time)}</span>
                    </div>
                    <div className="event-meta-item">
                      <MapPin size={14} />
                      <span>{ev.venue}</span>
                    </div>
                    <div className="event-meta-item">
                      <Users size={14} />
                      <span>{ev.available_seats} of {ev.max_capacity} seats left &middot; {formatFee(ev.registration_fee)}</span>
                    </div>
                  </div>
                </div>

                <div className="event-card-footer">
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{ev.organizer}</span>
                  <Link
                    to={`/events/${ev.id}`}
                    className={`btn btn-sm ${ev.can_register && !ev.my_registration ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    {ev.can_register && (!ev.my_registration || ev.my_registration.status === 'Cancelled')
                      ? 'View & Register'
                      : 'View Details'}
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </StudentLayout>
  )
}
