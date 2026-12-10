import { Navigate, Outlet } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import useAuth from '../features/auth/useAuth'

function ProtectedRoute() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <main className="auth-page" role="status" aria-live="polite">
        <span className="auth-loading">
          <LoaderCircle aria-hidden="true" className="auth-spinner" size={20} />
          Checking your session…
        </span>
      </main>
    )
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />
}

export default ProtectedRoute
