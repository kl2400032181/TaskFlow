import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleCheck,
  ListTodo,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

const taskStatuses = [
  { value: 'todo', label: 'To do' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
]

const taskPriorities = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

function getRequestError(error, fallback) {
  const message = error.response?.data?.message
  return typeof message === 'string' && message.trim() ? message : fallback
}

function formatDateInput(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function formatTaskDate(value) {
  if (!value) {
    return 'No due date'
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

function TaskForm({ task, onCancel, onSubmit }) {
  const [values, setValues] = useState(() => ({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    dueDate: formatDateInput(task?.dueDate),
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
    if (!values.title.trim()) {
      errors.title = 'Task title is required.'
    } else if (values.title.trim().length > 200) {
      errors.title = 'Task title cannot exceed 200 characters.'
    }
    if (values.description.trim().length > 2000) {
      errors.description = 'Description cannot exceed 2000 characters.'
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSaving(true)
    setFormError('')
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        status: values.status,
        priority: values.priority,
        dueDate: values.dueDate || null,
      })
    } catch (error) {
      setFormError(
        getRequestError(error, 'Could not save this task. Please try again.'),
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="task-form-panel" aria-labelledby="task-form-title">
      <div className="task-form-heading">
        <div>
          <p className="page-eyebrow">{task ? 'Update task' : 'Add to this project'}</p>
          <h3 id="task-form-title">{task ? 'Edit task' : 'Create a task'}</h3>
        </div>
        <button
          aria-label="Close task form"
          className="project-icon-button"
          disabled={isSaving}
          onClick={onCancel}
          type="button"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>

      <form className="task-form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="project-alert project-alert-error" role="alert">
            <AlertCircle aria-hidden="true" size={17} />
            <span>{formError}</span>
          </div>
        )}

        <div className="task-form-grid">
          <label className="task-form-field task-form-wide" htmlFor="task-title">
            <span>Task title <span aria-hidden="true">*</span></span>
            <input
              aria-describedby={fieldErrors.title ? 'task-title-error' : undefined}
              aria-invalid={Boolean(fieldErrors.title)}
              autoComplete="off"
              id="task-title"
              maxLength={200}
              name="title"
              onChange={updateField}
              placeholder="What needs to get done?"
              value={values.title}
            />
            {fieldErrors.title && (
              <small className="project-field-error" id="task-title-error">
                {fieldErrors.title}
              </small>
            )}
          </label>

          <label className="task-form-field task-form-wide" htmlFor="task-description">
            <span>Description</span>
            <textarea
              aria-describedby={
                fieldErrors.description ? 'task-description-error' : undefined
              }
              aria-invalid={Boolean(fieldErrors.description)}
              id="task-description"
              maxLength={2000}
              name="description"
              onChange={updateField}
              placeholder="Add helpful details (optional)"
              rows={3}
              value={values.description}
            />
            {fieldErrors.description && (
              <small className="project-field-error" id="task-description-error">
                {fieldErrors.description}
              </small>
            )}
          </label>

          <label className="task-form-field" htmlFor="task-status">
            <span>Status</span>
            <select
              id="task-status"
              name="status"
              onChange={updateField}
              value={values.status}
            >
              {taskStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>

          <label className="task-form-field" htmlFor="task-priority">
            <span>Priority</span>
            <select
              id="task-priority"
              name="priority"
              onChange={updateField}
              value={values.priority}
            >
              {taskPriorities.map((priority) => (
                <option key={priority.value} value={priority.value}>
                  {priority.label}
                </option>
              ))}
            </select>
          </label>

          <label className="task-form-field" htmlFor="task-due-date">
            <span>Due date</span>
            <input
              id="task-due-date"
              name="dueDate"
              onChange={updateField}
              type="date"
              value={values.dueDate}
            />
          </label>
        </div>

        <div className="task-form-actions">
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
            ) : task ? (
              <Check aria-hidden="true" size={16} />
            ) : (
              <Plus aria-hidden="true" size={16} />
            )}
            {isSaving ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </section>
  )
}

function TaskCard({ task, onEdit, onDelete, isDeleting }) {
  const statusLabel =
    taskStatuses.find((status) => status.value === task.status)?.label || task.status
  const priorityLabel =
    taskPriorities.find((priority) => priority.value === task.priority)?.label ||
    task.priority

  return (
    <article className="task-card">
      <div className="task-card-top">
        <div className="task-card-badges">
          <span className={`task-status task-status-${task.status}`}>
            {statusLabel}
          </span>
          <span className={`task-priority task-priority-${task.priority}`}>
            {priorityLabel} priority
          </span>
        </div>
        <div className="task-card-actions">
          <button
            aria-label={`Edit ${task.title}`}
            className="project-icon-button"
            onClick={() => onEdit(task)}
            type="button"
          >
            <Pencil aria-hidden="true" size={16} />
          </button>
          <button
            aria-label={`Delete ${task.title}`}
            className="project-icon-button project-delete-button"
            disabled={isDeleting}
            onClick={() => onDelete(task)}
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

      <h3 className="task-card-title">
        <Link to={`/tasks/${task._id}`}>
          {task.title}
          <ArrowUpRight aria-hidden="true" size={15} />
        </Link>
      </h3>
      <p className="task-card-description">
        {task.description || 'No description added.'}
      </p>
      <div className="task-card-footer">
        <span className="task-card-due-date">
          <CalendarDays aria-hidden="true" size={15} />
          {formatTaskDate(task.dueDate)}
        </span>
        <Link className="task-detail-link" to={`/tasks/${task._id}`}>
          Details
          <ArrowUpRight aria-hidden="true" size={14} />
        </Link>
      </div>
    </article>
  )
}

function TaskSection({ projectId }) {
  const [tasks, setTasks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formMode, setFormMode] = useState(null)
  const [deletingTaskId, setDeletingTaskId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    api
      .get(`/projects/${encodeURIComponent(projectId)}/tasks`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!Array.isArray(data?.tasks)) {
          throw new Error('The task response was invalid.')
        }
        setTasks(data.tasks)
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          const message = error.response?.data?.message
          setLoadError(
            error.response?.status === 400
              ? 'This project link has an invalid ID.'
              : error.response?.status === 404
                ? 'This project was not found or you do not have access to it.'
                : typeof message === 'string' && message.trim()
                  ? message
                  : 'We could not load tasks for this project.',
          )
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [projectId, retryToken])

  const searchTerm = search.trim().toLowerCase()
  const filteredTasks = tasks.filter((task) => {
    const matchesStatus =
      statusFilter === 'all' || task.status === statusFilter
    const searchableText = `${task.title} ${task.description || ''}`.toLowerCase()
    return matchesStatus && searchableText.includes(searchTerm)
  })

  const taskCounts = taskStatuses.map((status) => ({
    ...status,
    count: tasks.filter((task) => task.status === status.value).length,
  }))

  function retryLoading() {
    setIsLoading(true)
    setLoadError('')
    setRetryToken((token) => token + 1)
  }

  function openCreateForm() {
    setActionError('')
    setSuccessMessage('')
    setFormMode('create')
  }

  function openEditForm(task) {
    setActionError('')
    setSuccessMessage('')
    setFormMode({ type: 'edit', task })
  }

  async function saveTask(values) {
    setActionError('')
    setSuccessMessage('')

    if (formMode === 'create') {
      const { data } = await api.post(
        `/projects/${encodeURIComponent(projectId)}/tasks`,
        values,
      )
      if (!data?.task) {
        throw new Error('The server did not return the created task.')
      }
      setTasks((current) => [data.task, ...current])
      setSuccessMessage('Task created successfully.')
    } else {
      const taskId = formMode.task._id
      const { data } = await api.put(`/tasks/${encodeURIComponent(taskId)}`, values)
      if (!data?.task) {
        throw new Error('The server did not return the updated task.')
      }
      setTasks((current) =>
        current.map((task) => (task._id === taskId ? data.task : task)),
      )
      setSuccessMessage('Task updated successfully.')
    }

    setFormMode(null)
    setLoadError('')
    setIsLoading(true)
    setRetryToken((token) => token + 1)
  }

  async function deleteTask(task) {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This action cannot be undone.`,
    )
    if (!confirmed) {
      return
    }

    setActionError('')
    setSuccessMessage('')
    setDeletingTaskId(task._id)
    try {
      await api.delete(`/tasks/${encodeURIComponent(task._id)}`)
      setTasks((current) => current.filter((item) => item._id !== task._id))
      setSuccessMessage(`"${task.title}" was deleted.`)
    } catch (error) {
      setActionError(
        getRequestError(error, 'Could not delete this task. Please try again.'),
      )
    } finally {
      setDeletingTaskId(null)
    }
  }

  const formTask = formMode === 'create' ? null : formMode?.task

  return (
    <section className="project-task-section" aria-labelledby="project-tasks-title">
      <div className="project-task-heading">
        <div>
          <p className="page-eyebrow">Project work</p>
          <h2 id="project-tasks-title">Tasks</h2>
        </div>
        <button className="project-primary-button" onClick={openCreateForm} type="button">
          <Plus aria-hidden="true" size={17} />
          New task
        </button>
      </div>

      {!isLoading && !loadError && (
        <div className="task-count-grid" aria-label="Task counts by status">
          {taskCounts.map((status) => (
            <article
              className={`task-count-card task-count-${status.value}`}
              key={status.value}
            >
              <span>{status.label}</span>
              <strong>{status.count}</strong>
            </article>
          ))}
        </div>
      )}

      {formMode && (
        <TaskForm
          key={formTask?._id || 'new-task'}
          onCancel={() => setFormMode(null)}
          onSubmit={saveTask}
          task={formTask}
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

      <div className="task-toolbar">
        <label className="project-search task-search">
          <Search aria-hidden="true" size={17} />
          <span className="visually-hidden">Search tasks</span>
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks…"
            type="search"
            value={search}
          />
        </label>
        <label className="project-filter">
          <span className="visually-hidden">Filter tasks by status</span>
          <select
            onChange={(event) => setStatusFilter(event.target.value)}
            value={statusFilter}
          >
            <option value="all">All statuses</option>
            {taskStatuses.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isLoading ? (
        <div className="projects-state task-state" role="status" aria-live="polite">
          <LoaderCircle aria-hidden="true" className="auth-spinner" size={21} />
          <span>Loading tasks…</span>
        </div>
      ) : loadError ? (
        <section className="projects-state-card task-state-card" role="alert">
          <span className="projects-empty-icon">
            <AlertCircle aria-hidden="true" size={22} />
          </span>
          <h3>Tasks could not be loaded</h3>
          <p>{loadError}</p>
          <button className="project-secondary-button" onClick={retryLoading} type="button">
            Try again
          </button>
        </section>
      ) : tasks.length === 0 ? (
        <section className="projects-state-card task-state-card">
          <span className="projects-empty-icon">
            <ListTodo aria-hidden="true" size={23} />
          </span>
          <h3>No tasks in this project</h3>
          <p>Create a task to break this project into manageable work.</p>
          <button className="project-primary-button" onClick={openCreateForm} type="button">
            <Plus aria-hidden="true" size={17} />
            Create task
          </button>
        </section>
      ) : filteredTasks.length === 0 ? (
        <section className="projects-state-card task-state-card">
          <span className="projects-empty-icon">
            <Search aria-hidden="true" size={22} />
          </span>
          <h3>No matching tasks</h3>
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
            Showing <strong>{filteredTasks.length}</strong> of{' '}
            <strong>{tasks.length}</strong> {tasks.length === 1 ? 'task' : 'tasks'}
          </div>
          <div className="task-card-grid">
            {filteredTasks.map((task) => (
              <TaskCard
                isDeleting={deletingTaskId === task._id}
                key={task._id}
                onDelete={deleteTask}
                onEdit={openEditForm}
                task={task}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

export default TaskSection
