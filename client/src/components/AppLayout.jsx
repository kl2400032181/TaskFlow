import { FolderKanban, LayoutDashboard, LogOut, Workflow } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import useAuth from '../features/auth/useAuth'

const navigationItems = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', Icon: FolderKanban },
]

function AppLayout() {
  const { logout, user } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <Link className="brand-link" to="/dashboard">
          <span className="brand-mark">
            <Workflow aria-hidden="true" size={19} />
          </span>
          <span>TaskFlow</span>
        </Link>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigationItems.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dashboard'}
              className={({ isActive }) => (isActive ? 'active' : undefined)}
            >
              <Icon aria-hidden="true" size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-note">
          <div className="sidebar-user">
            <span className="status-dot" aria-hidden="true" />
            <span>{user?.name || 'Signed in'}</span>
          </div>
          <button className="logout-button" onClick={handleLogout} type="button">
            <LogOut aria-hidden="true" size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <p>Smart project workspace</p>
          <span className="topbar-label">TaskFlow</span>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppLayout
