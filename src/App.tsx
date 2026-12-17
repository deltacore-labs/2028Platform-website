import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Layout } from './components/Layout'
import { useAuth } from './context/AuthContext'
import { queryClient } from './lib/queryClient'

const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })))
const LandingPage = lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })))
const EmergencyPage = lazy(() => import('./pages/EmergencyPage').then(m => ({ default: m.EmergencyPage })))
const AnnouncementsPage = lazy(() => import('./pages/AnnouncementsPage').then(m => ({ default: m.AnnouncementsPage })))
const UsersPage = lazy(() => import('./pages/UsersPage').then(m => ({ default: m.UsersPage })))
const TagsPage = lazy(() => import('./pages/TagsPage').then(m => ({ default: m.TagsPage })))
const GroupsPage = lazy(() => import('./pages/GroupsPage').then(m => ({ default: m.GroupsPage })))
const ContactsPage = lazy(() => import('./pages/ContactsPage').then(m => ({ default: m.ContactsPage })))
const EventsPage = lazy(() => import('./pages/EventsPage').then(m => ({ default: m.EventsPage })))
const OverviewPage = lazy(() => import('./pages/OverviewPage').then(m => ({ default: m.OverviewPage })))
const LegalPage = lazy(() => import('./pages/LegalPage').then(m => ({ default: m.LegalPage })))
const MatrixRoomsPage = lazy(() => import('./pages/MatrixRoomsPage').then(m => ({ default: m.MatrixRoomsPage })))
const AppearancePage = lazy(() => import('./pages/AppearancePage').then(m => ({ default: m.AppearancePage })))
const QuizAdminPage = lazy(() => import('./pages/QuizAdminPage').then(m => ({ default: m.QuizAdminPage })))
const QuizPlayPage = lazy(() => import('./pages/QuizPlayPage').then(m => ({ default: m.QuizPlayPage })))
const AuditLogPage = lazy(() => import('./pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })))

function AdminIndexRedirect() {
  const { appUser } = useAuth()
  return (
    <Navigate
      to={appUser?.role === 'malteser' ? '/admin/emergency' : '/admin/overview'}
      replace
    />
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <ThemeProvider>
          <Suspense fallback={<div className="min-h-screen grid place-items-center text-gray-500">Wird geladen…</div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/wallfahrt" element={<Navigate to="/" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/datenschutz" element={<LegalPage kind="privacy" />} />
            <Route path="/impressum" element={<LegalPage kind="imprint" />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminIndexRedirect />} />
              <Route
                path="overview"
                element={
                  <ProtectedRoute requiredRole="leader">
                    <OverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="emergency"
                element={
                  <ProtectedRoute requiredRole="emergency">
                    <EmergencyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="announcements"
                element={
                  <ProtectedRoute requiredRole="leader">
                    <AnnouncementsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="events"
                element={
                  <ProtectedRoute requiredRole="leader">
                    <EventsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="locations" element={<Navigate to="/admin/events" replace />} />
              <Route
                path="users"
                element={
                  <ProtectedRoute requiredRole="miniteam">
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="groups"
                element={
                  <ProtectedRoute requiredRole="miniteam">
                    <GroupsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="tags"
                element={
                  <ProtectedRoute requiredRole="miniteam">
                    <TagsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="matrix"
                element={
                  <ProtectedRoute requiredRole="miniteam">
                    <MatrixRoomsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="dioceses" element={<Navigate to="/admin/overview" replace />} />
              <Route
                path="contacts"
                element={
                  <ProtectedRoute requiredRole="miniteam">
                    <ContactsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="quiz-tour"
                element={
                  <ProtectedRoute requiredRole="miniteam">
                    <QuizAdminPage />
                  </ProtectedRoute>
                }
              />
              {/* Testen/Spielen der Quiz-Tour im Browser – für alle angemeldeten Personen. */}
              <Route path="quiz-spielen" element={<QuizPlayPage />} />
              <Route
                path="activity"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AuditLogPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="appearance"
                element={
                  <ProtectedRoute requiredRole="dioceseAdmin">
                    <AppearancePage />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </ThemeProvider>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
