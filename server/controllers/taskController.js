const mongoose = require('mongoose')
const Project = require('../models/Project')
const Task = require('../models/Task')

const taskStatuses = new Set(['todo', 'in-progress', 'completed'])
const taskPriorities = new Set(['low', 'medium', 'high'])
const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/
const dateTimePattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/
const taskFields = new Set(['title', 'description', 'status', 'priority', 'dueDate'])

function parseDueDate(value) {
  if (value === null) {
    return { value: null }
  }
  if (
    typeof value !== 'string' ||
    (!dateOnlyPattern.test(value) && !dateTimePattern.test(value))
  ) {
    return { error: 'Due date must be an ISO date or datetime.' }
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return { error: 'Due date must be a valid date.' }
  }

  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  const calendarDate = new Date(Date.UTC(year, month - 1, day))
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() + 1 !== month ||
    calendarDate.getUTCDate() !== day
  ) {
    return { error: 'Due date must be a valid date.' }
  }

  return { value: date }
}

function validateTaskData(body, { creating = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' }
  }

  const unsupportedField = Object.keys(body).find(
    (field) => !taskFields.has(field),
  )
  if (unsupportedField) {
    return {
      error:
        unsupportedField === 'owner'
          ? 'Task owner is assigned from the authenticated user.'
          : unsupportedField === 'project'
            ? 'Task project is assigned from the project route.'
            : `Unsupported task field: ${unsupportedField}.`,
    }
  }

  const data = {}
  if (Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return { error: 'Task title is required.' }
    }
    if (body.title.trim().length > 200) {
      return { error: 'Task title cannot exceed 200 characters.' }
    }
    data.title = body.title.trim()
  } else if (creating) {
    return { error: 'Task title is required.' }
  }

  if (Object.hasOwn(body, 'description')) {
    if (typeof body.description !== 'string') {
      return { error: 'Task description must be a string.' }
    }
    if (body.description.trim().length > 2000) {
      return { error: 'Task description cannot exceed 2000 characters.' }
    }
    data.description = body.description.trim()
  }

  if (Object.hasOwn(body, 'status')) {
    if (typeof body.status !== 'string' || !taskStatuses.has(body.status)) {
      return { error: 'Status must be todo, in-progress, or completed.' }
    }
    data.status = body.status
  }

  if (Object.hasOwn(body, 'priority')) {
    if (typeof body.priority !== 'string' || !taskPriorities.has(body.priority)) {
      return { error: 'Priority must be low, medium, or high.' }
    }
    data.priority = body.priority
  }

  if (Object.hasOwn(body, 'dueDate')) {
    const parsedDate = parseDueDate(body.dueDate)
    if (parsedDate.error) {
      return { error: parsedDate.error }
    }
    data.dueDate = parsedDate.value
  }

  if (!creating && Object.keys(data).length === 0) {
    return { error: 'At least one task field must be provided.' }
  }

  return { data }
}

function invalidId(response, label) {
  return response.status(400).json({ message: `${label} must be a valid ObjectId.` })
}

function notFound(response, resource = 'Task') {
  return response.status(404).json({ message: `${resource} not found.` })
}

function handleTaskError(response, operation, error) {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return response.status(400).json({ message: 'Task data is invalid.' })
  }

  console.error(`Task ${operation} failed (${error.name || 'Error'}).`)
  return response
    .status(500)
    .json({ message: `Unable to ${operation} task.` })
}

async function findOwnedProject(projectId, userId) {
  return Project.findOne({ _id: projectId, owner: userId }).select('_id')
}

async function findOwnedTaskWithProject(taskId, userId) {
  const task = await Task.findOne({ _id: taskId, owner: userId })
  if (!task) {
    return null
  }

  const project = await findOwnedProject(task.project, userId)
  return project ? task : null
}

async function createProjectTask(request, response) {
  const { projectId } = request.params
  if (!mongoose.isObjectIdOrHexString(projectId)) {
    return invalidId(response, 'Project ID')
  }

  try {
    const project = await findOwnedProject(projectId, request.auth.userId)
    if (!project) {
      return notFound(response, 'Project')
    }

    const result = validateTaskData(request.body, { creating: true })
    if (result.error) {
      return response.status(400).json({ message: result.error })
    }

    const task = await Task.create({
      ...result.data,
      project: project._id,
      owner: request.auth.userId,
    })
    return response.status(201).json({ task })
  } catch (error) {
    return handleTaskError(response, 'create', error)
  }
}

async function listProjectTasks(request, response) {
  const { projectId } = request.params
  if (!mongoose.isObjectIdOrHexString(projectId)) {
    return invalidId(response, 'Project ID')
  }

  try {
    const project = await findOwnedProject(projectId, request.auth.userId)
    if (!project) {
      return notFound(response, 'Project')
    }

    const tasks = await Task.find({
      project: project._id,
      owner: request.auth.userId,
    }).sort({ createdAt: -1 })
    return response.status(200).json({ tasks })
  } catch (error) {
    return handleTaskError(response, 'list', error)
  }
}

async function getTask(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return invalidId(response, 'Task ID')
  }

  try {
    const task = await findOwnedTaskWithProject(id, request.auth.userId)
    if (!task) {
      return notFound(response)
    }
    return response.status(200).json({ task })
  } catch (error) {
    return handleTaskError(response, 'retrieve', error)
  }
}

async function updateTask(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return invalidId(response, 'Task ID')
  }

  try {
    const task = await findOwnedTaskWithProject(id, request.auth.userId)
    if (!task) {
      return notFound(response)
    }

    const result = validateTaskData(request.body)
    if (result.error) {
      return response.status(400).json({ message: result.error })
    }

    Object.assign(task, result.data)
    await task.save()
    return response.status(200).json({ task })
  } catch (error) {
    return handleTaskError(response, 'update', error)
  }
}

async function deleteTask(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return invalidId(response, 'Task ID')
  }

  try {
    const task = await findOwnedTaskWithProject(id, request.auth.userId)
    if (!task) {
      return notFound(response)
    }

    const deletedTask = await Task.findOneAndDelete({
      _id: task._id,
      owner: request.auth.userId,
      project: task.project,
    })
    if (!deletedTask) {
      return notFound(response)
    }
    return response.status(204).end()
  } catch (error) {
    return handleTaskError(response, 'delete', error)
  }
}

module.exports = {
  createProjectTask,
  deleteTask,
  getTask,
  listProjectTasks,
  updateTask,
}
