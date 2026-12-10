import { AlertCircle, ArrowLeft, CalendarDays, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import api from '../../lib/api'
import useAuth from '../auth/useAuth'

function formatDate(value) {
  if (!value) {
    return 'No due date'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function getTaskError(error) {
  const status = error.response?.status
  if (status === 401) {
    return 'Your session is no longer authorized. Sign in again to continue.'
  }
  if (status === 403) {
    return 'You do not have permission to view this task.'
  }
  if (status === 404) {
    return 'This task was not found or you do not have access to it.'
  }

  const message = error.response?.data?.message
  return typeof message === 'string' && message.trim()
    ? message
    : 'We could not load this task. Please try again.'
}

function TaskDetailPage() {
  const { taskId } = useParams()
  const { logout } = useAuth()
  const [result, setResult] = useState({
    taskId: null,
    task: null,
    error: '',
    status: null,
  })
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api
      .get(`/tasks/${encodeURIComponent(taskId)}`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!data?.task) {
          throw new Error('Task details were unavailable.')
        }
        setResult({ taskId, task: data.task, error: '', status: null })
      })
      .catch((requestError) => {
        if (controller.signal.aborted) {
          return
        }
        setResult({
          taskId,
          task: null,
          error: getTaskError(requestError),
          status: requestError.response?.status || null,
        })
      })
    return () => controller.abort()
  }, [taskId, retryToken])

  const currentResult = result.taskId === taskId ? result : null
  if (!currentResult) {
    return (
      <div className="dashboard-state" role="status" aria-live="polite">
        <LoaderCircle aria-hidden="true" className="auth-spinner" size={22} />
        <span>Loading task…</span>
      </div>
    )
  }

  if (currentResult.error) {
    const isUnauthorized = currentResult.status === 401
    return (
      <section className="dashboard-error" role="alert">
        <span className="dashboard-state-icon">
          <AlertCircle aria-hidden="true" size={21} />
        </span>
        <div>
          <h1>Task unavailable</h1>
          <p>{currentResult.error}</p>
          {isUnauthorized ? (
            <Link
              className="task-detail-back"
              onClick={logout}
              to="/login"
            >
              Sign in
            </Link>
          ) : (
            <Link className="task-detail-back" to="/dashboard">
              <ArrowLeft aria-hidden="true" size={15} />
              Back to dashboard
            </Link>
          )}
        </div>
        <button
          className="dashboard-retry"
          onClick={() => {
            setResult({ taskId: null, task: null, error: '', status: null })
            setRetryToken((token) => token + 1)
          }}
          type="button"
        >
          Try again
        </button>
      </section>
    )
  }

  const { task } = currentResult
  return (
    <>
      <PageHeader
        eyebrow="Task details"
        title={task.title}
        description={task.description || 'No description provided.'}
      />
      <section className="dashboard-panel task-detail-panel">
        <div className="task-detail-meta">
          <span className={`dashboard-status status-${task.status}`}>
            {task.status.replaceAll('-', ' ')}
          </span>
          <span className={`priority-badge priority-${task.priority}`}>
            {task.priority} priority
          </span>
          <span className="task-detail-date">
            <CalendarDays aria-hidden="true" size={16} />
            {formatDate(task.dueDate)}
          </span>
        </div>
        <Link className="task-detail-back" to={`/projects/${task.project}`}>
          <ArrowLeft aria-hidden="true" size={15} />
          Back to project
        </Link>
      </section>
    </>
  )
}

export default TaskDetailPage
