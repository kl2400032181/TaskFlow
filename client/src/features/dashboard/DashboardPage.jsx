import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FolderKanban,
  ListTodo,
  LoaderCircle,
  RefreshCw,
  Timer,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import useAuth from '../auth/useAuth'

const recentProjectLimit = 4
const upcomingTaskLimit = 5

function getTimestamp(value) {
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function formatDate(value, options = { month: 'short', day: 'numeric' }) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }
  return new Intl.DateTimeFormat(undefined, options).format(date)
}

function isUpcoming(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return false
  }
  const deadlineDay = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  )
  const today = new Date()
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  )
  return deadlineDay >= todayUtc
}

function getRequestError(error, fallback) {
  const message = error.response?.data?.message
  return typeof message === 'string' ? message : fallback
}

async function fetchDashboardData(signal) {
  const { data } = await api.get('/projects', { signal })
  if (!Array.isArray(data?.projects)) {
    throw new Error('The project response was invalid.')
  }

  const projects = data.projects
  const taskResponses = await Promise.allSettled(
    projects.map((project) =>
      api.get(`/projects/${encodeURIComponent(project._id)}/tasks`, {
        signal,
      }),
    ),
  )

  const tasks = []
  let failedTaskLists = 0
  for (const result of taskResponses) {
    if (
      result.status === 'fulfilled' &&
      Array.isArray(result.value.data?.tasks)
    ) {
      tasks.push(...result.value.data.tasks)
    } else {
      failedTaskLists += 1
    }
  }

  return { projects, tasks, failedTaskLists }
}

function StatusBadge({ status }) {
  const label = status.replaceAll('-', ' ')
  return <span className={`dashboard-status status-${status}`}>{label}</span>
}

function DashboardPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [taskError, setTaskError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchDashboardData(controller.signal)
      .then(({ projects: loadedProjects, tasks: loadedTasks, failedTaskLists }) => {
        if (controller.signal.aborted) {
          return
        }
        setProjects(loadedProjects)
        setTasks(loadedTasks)
        if (failedTaskLists > 0) {
          setTaskError(
            `Tasks for ${failedTaskLists} project${failedTaskLists === 1 ? '' : 's'} could not be loaded. Some dashboard totals may be incomplete.`,
          )
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(
            getRequestError(
              requestError,
              'We could not load your dashboard. Please try again.',
            ),
          )
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [reloadToken])

  const retryDashboard = () => {
    setIsLoading(true)
    setError('')
    setTaskError('')
    setReloadToken((token) => token + 1)
  }

  const metrics = useMemo(() => {
    const completed = tasks.filter((task) => task.status === 'completed').length
    const inProgress = tasks.filter(
      (task) => task.status === 'in-progress',
    ).length
    const pending = tasks.filter((task) => task.status === 'todo').length

    return [
      { label: 'Projects', value: projects.length, Icon: FolderKanban, tone: 'violet' },
      { label: 'Tasks', value: tasks.length, Icon: ListTodo, tone: 'blue' },
      { label: 'Completed', value: completed, Icon: CheckCircle2, tone: 'green' },
      { label: 'In progress', value: inProgress, Icon: Timer, tone: 'amber' },
      { label: 'Pending', value: pending, Icon: Clock3, tone: 'slate' },
    ]
  }, [projects, tasks])

  const recentProjects = useMemo(
    () =>
      [...projects]
        .sort((left, right) => getTimestamp(right.createdAt) - getTimestamp(left.createdAt))
        .slice(0, recentProjectLimit),
    [projects],
  )

  const projectNames = useMemo(
    () => new Map(projects.map((project) => [project._id, project.name])),
    [projects],
  )

  const upcomingTasks = useMemo(
    () =>
      tasks
        .filter(
          (task) =>
            task.status !== 'completed' && task.dueDate && isUpcoming(task.dueDate),
        )
        .sort((left, right) => getTimestamp(left.dueDate) - getTimestamp(right.dueDate))
        .slice(0, upcomingTaskLimit),
    [tasks],
  )

  const completedTasks = tasks.filter((task) => task.status === 'completed').length
  const inProgressTasks = tasks.filter(
    (task) => task.status === 'in-progress',
  ).length
  const pendingTasks = tasks.filter((task) => task.status === 'todo').length

  const statusProgress = [
    { label: 'Completed', count: completedTasks, className: 'progress-completed' },
    { label: 'In progress', count: inProgressTasks, className: 'progress-active' },
    { label: 'Pending', count: pendingTasks, className: 'progress-pending' },
  ]

  const projectProgress = recentProjects.map((project) => {
    const projectTasks = tasks.filter((task) => task.project === project._id)
    const completed = projectTasks.filter(
      (task) => task.status === 'completed',
    ).length
    return {
      ...project,
      completed,
      total: projectTasks.length,
      percentage: projectTasks.length
        ? Math.round((completed / projectTasks.length) * 100)
        : 0,
    }
  })

  if (isLoading) {
    return (
      <div className="dashboard-state" role="status" aria-live="polite">
        <LoaderCircle aria-hidden="true" className="auth-spinner" size={22} />
        <span>Loading your workspace…</span>
      </div>
    )
  }

  if (error) {
    return (
      <section className="dashboard-error" role="alert">
        <span className="dashboard-state-icon">
          <AlertCircle aria-hidden="true" size={21} />
        </span>
        <div>
          <h1>Dashboard unavailable</h1>
          <p>{error}</p>
        </div>
        <button className="dashboard-retry" onClick={retryDashboard} type="button">
          <RefreshCw aria-hidden="true" size={16} />
          Try again
        </button>
      </section>
    )
  }

  return (
    <>
      <header className="dashboard-heading">
        <div>
          <p className="page-eyebrow">Your workspace</p>
          <h1>Welcome back, {user?.name || 'there'}</h1>
          <p>Here is the latest overview of your projects and tasks.</p>
        </div>
        <Link className="dashboard-project-link" to="/projects">
          View projects
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </header>

      {taskError && (
        <div className="dashboard-warning" role="status">
          <AlertCircle aria-hidden="true" size={18} />
          <p>{taskError}</p>
          <button onClick={retryDashboard} type="button">
            Retry
          </button>
        </div>
      )}

      <section className="dashboard-metrics" aria-label="Workspace summary">
        {metrics.map(({ label, value, Icon, tone }) => (
          <article className="dashboard-metric" key={label}>
            <span className={`metric-icon metric-${tone}`}>
              <Icon aria-hidden="true" size={19} />
            </span>
            <p>{label}</p>
            <strong>{value}</strong>
          </article>
        ))}
      </section>

      <div className="dashboard-panels">
        <section className="dashboard-panel" aria-labelledby="recent-projects-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="page-eyebrow">Latest work</p>
              <h2 id="recent-projects-title">Recent projects</h2>
            </div>
            <Link aria-label="View all projects" className="panel-link" to="/projects">
              View all
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>

          {recentProjects.length === 0 ? (
            <div className="dashboard-empty">
              <FolderKanban aria-hidden="true" size={22} />
              <p>No projects yet.</p>
              <Link to="/projects">Open projects</Link>
            </div>
          ) : (
            <ul className="dashboard-project-list">
              {recentProjects.map((project) => (
                <li key={project._id}>
                  <Link
                    className="dashboard-project-row"
                    to={`/projects/${project._id}`}
                  >
                    <span className="project-row-icon">
                      <FolderKanban aria-hidden="true" size={18} />
                    </span>
                    <span className="project-row-content">
                      <strong>{project.name}</strong>
                      <span>
                        Updated{' '}
                        {formatDate(project.updatedAt || project.createdAt, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </span>
                    <StatusBadge status={project.status || 'planned'} />
                    <ArrowRight
                      aria-hidden="true"
                      className="project-row-arrow"
                      size={16}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dashboard-panel" aria-labelledby="upcoming-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="page-eyebrow">Stay on track</p>
              <h2 id="upcoming-title">Upcoming deadlines</h2>
            </div>
            <CalendarDays aria-hidden="true" className="panel-heading-icon" size={19} />
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="dashboard-empty">
              <CalendarDays aria-hidden="true" size={22} />
              <p>No upcoming deadlines.</p>
              <span>Tasks with future due dates will show here.</span>
            </div>
          ) : (
            <ul className="dashboard-task-list">
              {upcomingTasks.map((task) => (
                <li key={task._id}>
                  <Link className="dashboard-task-row" to={`/tasks/${task._id}`}>
                    <span className="task-row-icon">
                      <ListTodo aria-hidden="true" size={17} />
                    </span>
                    <span className="task-row-content">
                      <strong>{task.title}</strong>
                      <span>{projectNames.get(task.project) || 'Project'}</span>
                    </span>
                    <span className="task-deadline">
                      <CalendarDays aria-hidden="true" size={14} />
                      {formatDate(task.dueDate, {
                        month: 'short',
                        day: 'numeric',
                        timeZone: 'UTC',
                      })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="dashboard-panels dashboard-progress-panels">
        <section className="dashboard-panel" aria-labelledby="task-progress-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="page-eyebrow">Task status</p>
              <h2 id="task-progress-title">Progress overview</h2>
            </div>
            <ListTodo aria-hidden="true" className="panel-heading-icon" size={19} />
          </div>

          {tasks.length === 0 ? (
            <div className="dashboard-empty dashboard-empty-compact">
              <p>No task progress to show yet.</p>
            </div>
          ) : (
            <div className="status-progress-list">
              {statusProgress.map(({ label, count, className }) => {
                const percentage = Math.round((count / tasks.length) * 100)
                return (
                  <div className="status-progress-item" key={label}>
                    <div className="progress-label-row">
                      <span>{label}</span>
                      <span>
                        {count} <small>({percentage}%)</small>
                      </span>
                    </div>
                    <div
                      aria-label={`${label}: ${percentage}%`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={percentage}
                      className="progress-track"
                      role="progressbar"
                    >
                      <span
                        className={className}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="dashboard-panel" aria-labelledby="project-progress-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="page-eyebrow">By project</p>
              <h2 id="project-progress-title">Project progress</h2>
            </div>
            <Link aria-label="Browse projects" className="panel-link" to="/projects">
              Browse
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>

          {projectProgress.length === 0 ? (
            <div className="dashboard-empty dashboard-empty-compact">
              <p>No project progress to show yet.</p>
            </div>
          ) : (
            <ul className="project-progress-list">
              {projectProgress.map((project) => (
                <li key={project._id}>
                  <div className="progress-label-row">
                    <Link to={`/projects/${project._id}`}>{project.name}</Link>
                    <span>
                      {project.completed}/{project.total}
                    </span>
                  </div>
                  <div
                    aria-label={`${project.name}: ${project.percentage}% complete`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={project.percentage}
                    className="progress-track"
                    role="progressbar"
                  >
                    <span
                      className="progress-completed"
                      style={{ width: `${project.percentage}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

export default DashboardPage
