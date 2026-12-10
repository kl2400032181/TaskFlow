import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from '../components/AppLayout'
import NotFoundPage from '../components/NotFoundPage'
import ProtectedRoute from '../components/ProtectedRoute'
import { AuthProvider } from '../features/auth/AuthProvider'
import LoginPage from '../features/auth/LoginPage'
import RegisterPage from '../features/auth/RegisterPage'
import DashboardPage from '../features/dashboard/DashboardPage'
import ProjectDetailPage from '../features/projects/ProjectDetailPage'
import ProjectsPage from '../features/projects/ProjectsPage'
import TaskDetailPage from '../features/tasks/TaskDetailPage'

function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/tasks/:taskId" element={<TaskDetailPage />} />
              <Route
                path="/projects/:projectId"
                element={<ProjectDetailPage />}
              />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default AppRouter
