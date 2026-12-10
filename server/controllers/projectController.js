const mongoose = require('mongoose')
const Project = require('../models/Project')
const Task = require('../models/Task')

const projectStatuses = new Set(['planned', 'in-progress', 'on-hold', 'completed'])
const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/
const dateTimePattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/
const projectFields = new Set([
  'name',
  'description',
  'status',
  'startDate',
  'dueDate',
])

function parseProjectDate(value, field) {
  if (value === null) {
    return { value: null }
  }
  if (
    typeof value !== 'string' ||
    (!dateOnlyPattern.test(value) && !dateTimePattern.test(value))
  ) {
    return { error: `${field} must be an ISO date or datetime.` }
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return { error: `${field} must be a valid date.` }
  }

  const datePart = value.slice(0, 10)
  const [year, month, day] = datePart.split('-').map(Number)
  const calendarDate = new Date(datePart)
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() + 1 !== month ||
    calendarDate.getUTCDate() !== day
  ) {
    return { error: `${field} must be a valid date.` }
  }

  return { value: date }
}

function validateProjectData(body, { creating = false, existingProject } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' }
  }

  const unsupportedField = Object.keys(body).find(
    (field) => !projectFields.has(field),
  )
  if (unsupportedField) {
    return {
      error:
        unsupportedField === 'owner'
          ? 'Project owner is assigned from the authenticated user.'
          : `Unsupported project field: ${unsupportedField}.`,
    }
  }

  const data = {}
  if (Object.hasOwn(body, 'name')) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      return { error: 'Project name is required.' }
    }
    if (body.name.trim().length > 120) {
      return { error: 'Project name cannot exceed 120 characters.' }
    }
    data.name = body.name.trim()
  } else if (creating) {
    return { error: 'Project name is required.' }
  }

  if (Object.hasOwn(body, 'description')) {
    if (typeof body.description !== 'string') {
      return { error: 'Project description must be a string.' }
    }
    if (body.description.trim().length > 2000) {
      return { error: 'Project description cannot exceed 2000 characters.' }
    }
    data.description = body.description.trim()
  }

  if (Object.hasOwn(body, 'status')) {
    if (typeof body.status !== 'string' || !projectStatuses.has(body.status)) {
      return {
        error: `Status must be one of: ${Array.from(projectStatuses).join(', ')}.`,
      }
    }
    data.status = body.status
  }

  for (const field of ['startDate', 'dueDate']) {
    if (!Object.hasOwn(body, field)) {
      continue
    }
    const parsedDate = parseProjectDate(body[field], field)
    if (parsedDate.error) {
      return { error: parsedDate.error }
    }
    data[field] = parsedDate.value
  }

  if (!creating && Object.keys(data).length === 0) {
    return { error: 'At least one project field must be provided.' }
  }

  const startDate =
    data.startDate !== undefined ? data.startDate : existingProject?.startDate
  const dueDate = data.dueDate !== undefined ? data.dueDate : existingProject?.dueDate
  if (startDate && dueDate && startDate > dueDate) {
    return { error: 'Start date cannot be after due date.' }
  }

  return { data }
}

function invalidProjectId(response) {
  return response.status(400).json({ message: 'Project ID must be a valid ObjectId.' })
}

function notFound(response) {
  return response.status(404).json({ message: 'Project not found.' })
}

function handleProjectError(response, operation, error) {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return response.status(400).json({ message: 'Project data is invalid.' })
  }

  console.error(`Project ${operation} failed (${error.name || 'Error'}).`)
  return response
    .status(500)
    .json({ message: `Unable to ${operation} project.` })
}

async function createProject(request, response) {
  const result = validateProjectData(request.body, { creating: true })
  if (result.error) {
    return response.status(400).json({ message: result.error })
  }

  try {
    const project = await Project.create({
      ...result.data,
      owner: request.auth.userId,
    })
    return response.status(201).json({ project })
  } catch (error) {
    return handleProjectError(response, 'create', error)
  }
}

async function listProjects(request, response) {
  try {
    const projects = await Project.find({ owner: request.auth.userId }).sort({
      createdAt: -1,
    })
    return response.status(200).json({ projects })
  } catch (error) {
    return handleProjectError(response, 'list', error)
  }
}

async function getProject(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return invalidProjectId(response)
  }

  try {
    const project = await Project.findOne({
      _id: id,
      owner: request.auth.userId,
    })
    if (!project) {
      return notFound(response)
    }
    return response.status(200).json({ project })
  } catch (error) {
    return handleProjectError(response, 'retrieve', error)
  }
}

async function updateProject(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return invalidProjectId(response)
  }

  try {
    const project = await Project.findOne({
      _id: id,
      owner: request.auth.userId,
    })
    if (!project) {
      return notFound(response)
    }

    const result = validateProjectData(request.body, { existingProject: project })
    if (result.error) {
      return response.status(400).json({ message: result.error })
    }

    Object.assign(project, result.data)
    await project.save()
    return response.status(200).json({ project })
  } catch (error) {
    return handleProjectError(response, 'update', error)
  }
}

async function deleteProject(request, response) {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return invalidProjectId(response)
  }

  try {
    const project = await Project.findOne({
      _id: id,
      owner: request.auth.userId,
    })
    if (!project) {
      return notFound(response)
    }

    await Task.deleteMany({
      project: project._id,
      owner: request.auth.userId,
    })

    const deletedProject = await Project.findOneAndDelete({
      _id: project._id,
      owner: request.auth.userId,
    })
    if (!deletedProject) {
      return notFound(response)
    }

    return response.status(204).end()
  } catch (error) {
    return handleProjectError(response, 'delete', error)
  }
}

module.exports = {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
}
