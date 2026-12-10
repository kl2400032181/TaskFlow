import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Clock3,
  FolderKanban,
  LoaderCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../../lib/api'
import TaskSection from '../tasks/TaskSection'

const projectStatusLabels = {
  planned: 'Planned',
  'in-progress': 'In progress',
  'on-hold': 'On hold',
  completed: 'Completed',
}

function formatProjectDate(value) {
  if (!value) {
    return 'Not set'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function getProjectError(error) {
  if (error.response?.status === 400) {
    return 'This project link has an invalid ID.'
  }
  if (error.response?.status === 401) {
    return 'Your session is no longer authorized. Please sign in again.'
  }
  if (error.response?.status === 404) {
    return 'This project was not found or you do not have access to it.'
  }
  const message = error.response?.data?.message
  return typeof message === 'string' && message.trim()
    ? message
    : 'We could not load this project. Please try again.'
}

function ProjectDetailPage() {
  const { projectId } = useParams()
  const [result, setResult] = useState({ projectId: null, project: null, error: '' })
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api
      .get(`/projects/${encodeURIComponent(projectId)}`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!data?.project) {
          throw new Error('Project details were unavailable.')
        }
        setResult({ projectId, project: data.project, error: '' })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({
            projectId,
            project: null,
            error: getProjectError(error),
          })
        }
      })
    return () => controller.abort()
  }, [projectId, retryToken])

  const currentResult = result.projectId === projectId ? result : null

  if (!currentResult) {
    return (
      <div className="project-detail-loading" role="status" aria-live="polite">
        <LoaderCircle aria-hidden="true" className="auth-spinner" size={22} />
        <span>Loading project…</span>
      </div>
    )
  }

  if (currentResult.error) {
    const isUnauthorized = currentResult.error.startsWith('Your session')
    return (
      <section className="project-detail-error" role="alert">
        <span className="project-detail-error-icon">
          <AlertCircle aria-hidden="true" size={21} />
        </span>
        <div>
          <p className="page-eyebrow">Project unavailable</p>
          <h1>We could not open this project</h1>
          <p>{currentResult.error}</p>
          <div className="project-detail-error-actions">
            {isUnauthorized ? (
              <Link className="project-detail-back" to="/login">
                Sign in
              </Link>
            ) : (
              <button
                className="project-secondary-button"
                onClick={() => {
                  setResult({ projectId: null, project: null, error: '' })
                  setRetryToken((token) => token + 1)
                }}
                type="button"
              >
                Try again
              </button>
            )}
            <Link className="project-detail-back" to="/projects">
              <ArrowLeft aria-hidden="true" size={15} />
              Back to projects
            </Link>
          </div>
        </div>
      </section>
    )
  }

  const { project } = currentResult
  const statusLabel = projectStatusLabels[project.status] || project.status

  return (
    <>
      <Link className="project-detail-back project-detail-back-top" to="/projects">
        <ArrowLeft aria-hidden="true" size={15} />
        All projects
      </Link>

      <header className="project-detail-heading">
        <div className="project-detail-title-row">
          <span className="project-detail-icon">
            <FolderKanban aria-hidden="true" size={23} />
          </span>
          <div>
            <p className="page-eyebrow">Project overview</p>
            <div className="project-detail-title">
              <h1>{project.name}</h1>
              <span className={`project-status project-status-${project.status}`}>
                {statusLabel}
              </span>
            </div>
          </div>
        </div>
        <p>{project.description || 'No description added for this project.'}</p>
      </header>

      <section className="project-summary-grid" aria-label="Project summary">
        <article className="project-summary-card">
          <span className="project-summary-icon">
            <CalendarDays aria-hidden="true" size={18} />
          </span>
          <div>
            <p>Start date</p>
            <strong>{formatProjectDate(project.startDate)}</strong>
          </div>
        </article>
        <article className="project-summary-card">
          <span className="project-summary-icon project-summary-due">
            <Clock3 aria-hidden="true" size={18} />
          </span>
          <div>
            <p>Due date</p>
            <strong>{formatProjectDate(project.dueDate)}</strong>
          </div>
        </article>
      </section>

      <TaskSection key={project._id} projectId={project._id} />
    </>
  )
}

export default ProjectDetailPage
