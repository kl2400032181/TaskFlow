import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleCheck,
  Clock3,
  FolderKanban,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import api from '../../lib/api'

const projectStatuses = [
  { value: 'planned', label: 'Planned' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'on-hold', label: 'On hold' },
  { value: 'completed', label: 'Completed' },
]

function getErrorMessage(error, fallback) {
  const message = error.response?.data?.message
  return typeof message === 'string' && message.trim() ? message : fallback
}

function getDateInputValue(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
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

function ProjectForm({ project, onCancel, onSubmit }) {
  const [values, setValues] = useState(() => ({
    name: project?.name || '',
    description: project?.description || '',
    status: project?.status || 'planned',
    startDate: getDateInputValue(project?.startDate),
    dueDate: getDateInputValue(project?.dueDate),
  }))
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const errors = {}

    if (!values.name.trim()) {
      errors.name = 'Project name is required.'
    } else if (values.name.trim().length > 120) {
      errors.name = 'Project name cannot exceed 120 characters.'
    }

    if (values.description.trim().length > 2000) {
      errors.description = 'Description cannot exceed 2000 characters.'
    }

    if (values.startDate && values.dueDate && values.startDate > values.dueDate) {
      errors.dueDate = 'Due date cannot be before the start date.'
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSaving(true)
    setFormError('')
    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description.trim(),
        status: values.status,
        startDate: values.startDate || null,
        dueDate: values.dueDate || null,
      })
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Could not save this project. Please try again.'),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const heading = project ? 'Edit project' : 'Create a project'

  return (
    <section className="project-form-panel" aria-labelledby="project-form-title">
      <div className="project-form-heading">
        <div>
          <p className="page-eyebrow">{project ? 'Update details' : 'Get started'}</p>
          <h2 id="project-form-title">{heading}</h2>
        </div>
        <button
          aria-label="Close project form"
          className="project-icon-button"
          disabled={isSaving}
          onClick={onCancel}
          type="button"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>

      <form className="project-form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="project-alert project-alert-error" role="alert">
            <AlertCircle aria-hidden="true" size={17} />
            <span>{formError}</span>
          </div>
        )}

        <div className="project-form-grid">
          <label className="project-form-field project-form-wide" htmlFor="project-name">
            <span>Project name <span aria-hidden="true">*</span></span>
            <input
              aria-describedby={fieldErrors.name ? 'project-name-error' : undefined}
              aria-invalid={Boolean(fieldErrors.name)}
              autoComplete="off"
              id="project-name"
              maxLength={120}
              name="name"
              onChange={updateField}
              placeholder="e.g. Website redesign"
              value={values.name}
            />
            {fieldErrors.name && (
              <small className="project-field-error" id="project-name-error">
                {fieldErrors.name}
              </small>
            )}
          </label>

          <label
            className="project-form-field project-form-wide"
            htmlFor="project-description"
          >
            <span>Description</span>
            <textarea
              aria-describedby={
                fieldErrors.description ? 'project-description-error' : undefined
              }
              aria-invalid={Boolean(fieldErrors.description)}
              id="project-description"
              maxLength={2000}
              name="description"
              onChange={updateField}
              placeholder="What is this project about?"
              rows={3}
              value={values.description}
            />
            {fieldErrors.description && (
              <small className="project-field-error" id="project-description-error">
                {fieldErrors.description}
              </small>
            )}
          </label>

          <label className="project-form-field" htmlFor="project-status">
            <span>Status</span>
            <select
              id="project-status"
              name="status"
              onChange={updateField}
              value={values.status}
            >
              {projectStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>

          <label className="project-form-field" htmlFor="project-start-date">
            <span>Start date</span>
            <input
              id="project-start-date"
              name="startDate"
              onChange={updateField}
              type="date"
              value={values.startDate}
            />
          </label>

          <label className="project-form-field" htmlFor="project-due-date">
            <span>Due date</span>
            <input
              aria-describedby={fieldErrors.dueDate ? 'project-due-date-error' : undefined}
              aria-invalid={Boolean(fieldErrors.dueDate)}
              id="project-due-date"
              name="dueDate"
              onChange={updateField}
              type="date"
              value={values.dueDate}
            />
            {fieldErrors.dueDate && (
              <small className="project-field-error" id="project-due-date-error">
                {fieldErrors.dueDate}
              </small>
            )}
          </label>
        </div>

        <div className="project-form-actions">
          <button
            className="project-secondary-button"
            disabled={isSaving}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button className="project-primary-button" disabled={isSaving} type="submit">
            {isSaving ? (
              <LoaderCircle aria-hidden="true" className="auth-spinner" size={16} />
            ) : project ? (
              <Check aria-hidden="true" size={16} />
            ) : (
              <Plus aria-hidden="true" size={16} />
            )}
            {isSaving ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </section>
  )
}

function ProjectCard({ project, isDeleting, onEdit, onDelete }) {
  const statusLabel =
    projectStatuses.find((status) => status.value === project.status)?.label ||
    project.status

  return (
    <article className="project-card">
      <div className="project-card-top">
        <span className="project-card-icon">
          <FolderKanban aria-hidden="true" size={20} />
        </span>
        <span className={`project-status project-status-${project.status}`}>
          {statusLabel}
        </span>
      </div>

      <h2 className="project-card-title">
        <Link to={`/projects/${project._id}`}>
          {project.name}
          <ArrowUpRight aria-hidden="true" size={16} />
        </Link>
      </h2>
      <p className="project-card-description">
        {project.description || 'No description added.'}
      </p>

      <div className="project-card-dates">
        <div>
          <CalendarDays aria-hidden="true" size={15} />
          <span>
            <small>Starts</small>
            {formatProjectDate(project.startDate)}
          </span>
        </div>
        <div>
          <Clock3 aria-hidden="true" size={15} />
          <span>
            <small>Due date</small>
            {formatProjectDate(project.dueDate)}
          </span>
        </div>
      </div>

      <div className="project-card-footer">
        <Link className="project-open-link" to={`/projects/${project._id}`}>
          Open project
          <ArrowUpRight aria-hidden="true" size={15} />
        </Link>
        <div className="project-card-actions">
          <button
            aria-label={`Edit ${project.name}`}
            className="project-icon-button"
            onClick={() => onEdit(project)}
            type="button"
          >
            <Pencil aria-hidden="true" size={16} />
          </button>
          <button
            aria-label={`Delete ${project.name}`}
            className="project-icon-button project-delete-button"
            disabled={isDeleting}
            onClick={() => onDelete(project)}
            type="button"
          >
            {isDeleting ? (
              <LoaderCircle
                aria-hidden="true"
                className="auth-spinner"
                size={16}
              />
            ) : (
              <Trash2 aria-hidden="true" size={16} />
            )}
          </button>
        </div>
      </div>
    </article>
  )
}

function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formMode, setFormMode] = useState(null)
  const [deletingProjectId, setDeletingProjectId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    api
      .get('/projects', { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.projects)) {
          throw new Error('The project response was invalid.')
        }
        setProjects(data.projects)
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(
            getErrorMessage(error, 'We could not load your projects. Please try again.'),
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

  const searchTerm = search.trim().toLowerCase()
  const filteredProjects = projects.filter((project) => {
    const matchesStatus =
      statusFilter === 'all' || project.status === statusFilter
    const searchableText = `${project.name} ${project.description || ''}`.toLowerCase()
    return matchesStatus && searchableText.includes(searchTerm)
  })

  function retryLoading() {
    setIsLoading(true)
    setLoadError('')
    setReloadToken((token) => token + 1)
  }

  function openCreateForm() {
    setActionError('')
    setSuccessMessage('')
    setFormMode('create')
  }

  function openEditForm(project) {
    setActionError('')
    setSuccessMessage('')
    setFormMode({ type: 'edit', project })
  }

  async function saveProject(values) {
    setActionError('')
    setSuccessMessage('')

    if (formMode === 'create') {
      const { data } = await api.post('/projects', values)
      if (!data?.project) {
        throw new Error('The server did not return the created project.')
      }
      setProjects((current) => [data.project, ...current])
      setSuccessMessage('Project created successfully.')
    } else {
      const projectId = formMode.project._id
      const { data } = await api.put(`/projects/${projectId}`, values)
      if (!data?.project) {
        throw new Error('The server did not return the updated project.')
      }
      setProjects((current) =>
        current.map((project) =>
          project._id === projectId ? data.project : project,
        ),
      )
      setSuccessMessage('Project updated successfully.')
    }

    setFormMode(null)
    setLoadError('')
    setIsLoading(true)
    setReloadToken((token) => token + 1)
  }

  async function deleteProject(project) {
    const confirmed = window.confirm(
      `Delete "${project.name}"? This action cannot be undone.`,
    )
    if (!confirmed) {
      return
    }

    setActionError('')
    setSuccessMessage('')
    setDeletingProjectId(project._id)
    try {
      await api.delete(`/projects/${project._id}`)
      setProjects((current) =>
        current.filter((item) => item._id !== project._id),
      )
      setSuccessMessage(`"${project.name}" was deleted.`)
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not delete this project. Please try again.'),
      )
    } finally {
      setDeletingProjectId(null)
    }
  }

  const formProject = formMode === 'create' ? null : formMode?.project

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Organize work into focused projects and track progress."
      />

      <div className="projects-toolbar">
        <div className="projects-controls">
          <label className="project-search">
            <Search aria-hidden="true" size={17} />
            <span className="visually-hidden">Search projects</span>
            <input
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects…"
              type="search"
              value={search}
            />
          </label>
          <label className="project-filter">
            <span className="visually-hidden">Filter by status</span>
            <select
              onChange={(event) => setStatusFilter(event.target.value)}
              value={statusFilter}
            >
              <option value="all">All statuses</option>
              {projectStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="project-primary-button" onClick={openCreateForm} type="button">
          <Plus aria-hidden="true" size={17} />
          New project
        </button>
      </div>

      {formMode && (
        <ProjectForm
          key={formProject?._id || 'new-project'}
          onCancel={() => setFormMode(null)}
          onSubmit={saveProject}
          project={formProject}
        />
      )}

      {successMessage && (
        <div className="project-alert project-alert-success" role="status">
          <CircleCheck aria-hidden="true" size={18} />
          <span>{successMessage}</span>
          <button
            aria-label="Dismiss success message"
            className="project-alert-dismiss"
            onClick={() => setSuccessMessage('')}
            type="button"
          >
            <X aria-hidden="true" size={16} />
          </button>
        </div>
      )}

      {actionError && (
        <div className="project-alert project-alert-error" role="alert">
          <AlertCircle aria-hidden="true" size={18} />
          <span>{actionError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="projects-state" role="status" aria-live="polite">
          <LoaderCircle aria-hidden="true" className="auth-spinner" size={21} />
          <span>Loading projects…</span>
        </div>
      ) : loadError ? (
        <section className="projects-state-card" role="alert">
          <span className="projects-empty-icon">
            <AlertCircle aria-hidden="true" size={22} />
          </span>
          <h2>Projects could not be loaded</h2>
          <p>{loadError}</p>
          <button className="project-secondary-button" onClick={retryLoading} type="button">
            Try again
          </button>
        </section>
      ) : projects.length === 0 ? (
        <section className="projects-state-card">
          <span className="projects-empty-icon">
            <FolderKanban aria-hidden="true" size={23} />
          </span>
          <h2>No projects yet</h2>
          <p>Create your first project to start organizing your work.</p>
          <button className="project-primary-button" onClick={openCreateForm} type="button">
            <Plus aria-hidden="true" size={17} />
            Create project
          </button>
        </section>
      ) : filteredProjects.length === 0 ? (
        <section className="projects-state-card projects-filter-empty">
          <span className="projects-empty-icon">
            <Search aria-hidden="true" size={22} />
          </span>
          <h2>No matching projects</h2>
          <p>Try a different search or status filter.</p>
          <button
            className="project-secondary-button"
            onClick={() => {
              setSearch('')
              setStatusFilter('all')
            }}
            type="button"
          >
            Clear filters
          </button>
        </section>
      ) : (
        <>
          <div className="projects-results">
            Showing <strong>{filteredProjects.length}</strong> of{' '}
            <strong>{projects.length}</strong>{' '}
            {projects.length === 1 ? 'project' : 'projects'}
          </div>
          <div className="project-card-grid">
            {filteredProjects.map((project) => (
              <ProjectCard
                isDeleting={deletingProjectId === project._id}
                key={project._id}
                onDelete={deleteProject}
                onEdit={openEditForm}
                project={project}
              />
            ))}
          </div>
        </>
      )}
    </>
  )
}

export default ProjectsPage
