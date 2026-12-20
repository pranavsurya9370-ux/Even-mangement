import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ConfigProvider } from './context/ConfigContext'
import { ToastProvider } from './context/ToastContext'
import ProtectedRoute from './components/ProtectedRoute'

import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import SetupAdminPage from './pages/auth/SetupAdminPage'

import StudentEventsPage from './pages/student/StudentEventsPage'
import StudentEventDetailPage from './pages/student/StudentEventDetailPage'
import StudentMyRegistrationsPage from './pages/student/StudentMyRegistrationsPage'

import DashboardPage from './pages/admin/DashboardPage'
import EventsListPage from './pages/admin/EventsListPage'
import EventCreatePage from './pages/admin/EventCreatePage'
import EventEditPage from './pages/admin/EventEditPage'
import EventDetailPage from './pages/admin/EventDetailPage'
import RegistrationsPage from './pages/admin/RegistrationsPage'
import ParticipantsPage from './pages/admin/ParticipantsPage'
import AttendancePage from './pages/admin/AttendancePage'
import CoordinatorsPage from './pages/admin/CoordinatorsPage'
import ReportsPage from './pages/admin/ReportsPage'
import SettingsPage from './pages/admin/SettingsPage'

const STAFF_ROLES = ['admin', 'coordinator']

export default function App() {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              {/* Public / Auth */}
              <Route path="/" element={<Navigate to="/events" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/setup" element={<SetupAdminPage />} />

              {/* Student Portal */}
              <Route path="/events" element={<StudentEventsPage />} />
              <Route path="/events/:eventId" element={<StudentEventDetailPage />} />
              <Route
                path="/my-registrations"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentMyRegistrationsPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin / Event Coordinator Portal */}
              <Route
                path="/admin"
                element={<Navigate to="/admin/dashboard" replace />}
              />
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <EventsListPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events/new"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <EventCreatePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events/:eventId"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <EventDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events/:eventId/edit"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <EventEditPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/registrations"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <RegistrationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/participants"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <ParticipantsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/attendance"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <AttendancePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/coordinators"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <CoordinatorsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute allowedRoles={STAFF_ROLES}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/events" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </ConfigProvider>
    </BrowserRouter>
  )
}
