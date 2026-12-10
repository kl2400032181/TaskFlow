const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const path = require('node:path')
const dotenv = require('dotenv')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')

dotenv.config({ path: path.join(__dirname, '..', '.env') })

const app = require('../app')
const Project = require('../models/Project')
const Task = require('../models/Task')
const User = require('../models/User')

const databaseName = `taskflow_tasks_test_${process.pid}_${Date.now()}`
let server
let baseUrl
let ownerId
let ownerToken
let otherUserToken
let ownProjectId
let otherProjectId
let taskId
let inconsistentTaskId

before(async () => {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    throw new Error('MONGO_URI and JWT_SECRET are required to run task tests.')
  }

  await mongoose.connect(process.env.MONGO_URI, { dbName: databaseName })
  await Promise.all([User.init(), Project.init(), Task.init()])

  const [owner, otherUser] = await User.create([
    {
      name: 'Task Owner',
      email: `task-owner-${process.pid}@example.test`,
      password: 'Task-test-password-123',
    },
    {
      name: 'Other Task User',
      email: `task-other-${process.pid}@example.test`,
      password: 'Task-test-password-456',
    },
  ])
  ownerId = owner._id.toString()
  ownerToken = jwt.sign({ sub: ownerId }, process.env.JWT_SECRET, {
    expiresIn: '5m',
  })
  otherUserToken = jwt.sign(
    { sub: otherUser._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: '5m' },
  )

  const [ownProject, otherProject] = await Project.create([
    { name: 'Owner project', owner: owner._id },
    { name: 'Other user project', owner: otherUser._id },
  ])
  ownProjectId = ownProject._id.toString()
  otherProjectId = otherProject._id.toString()

  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
})

async function request(route, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body !== undefined) {
    headers['content-type'] = 'application/json'
  }
  if (token) {
    headers.authorization = `Bearer ${token}`
  }

  const result = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await result.text()

  return {
    status: result.status,
    body: text ? JSON.parse(text) : null,
  }
}

test('task CRUD requires authentication and enforces project ownership', async (context) => {
  const validId = '507f1f77bcf86cd799439011'
  let createdTask

  await context.test('requires authentication on every task endpoint', async () => {
    const requests = [
      request(`/api/projects/${ownProjectId}/tasks`, {
        method: 'POST',
        body: { title: 'No token' },
      }),
      request(`/api/projects/${ownProjectId}/tasks`),
      request(`/api/tasks/${validId}`),
      request(`/api/tasks/${validId}`, {
        method: 'PUT',
        body: { title: 'No token' },
      }),
      request(`/api/tasks/${validId}`, { method: 'DELETE' }),
    ]

    for (const result of await Promise.all(requests)) {
      assert.equal(result.status, 401)
    }
  })

  await context.test('validates project IDs and parent ownership', async () => {
    const invalidProjectId = await request('/api/projects/not-an-id/tasks', {
      token: ownerToken,
    })
    assert.equal(invalidProjectId.status, 400)
    assert.equal(
      invalidProjectId.body.message,
      'Project ID must be a valid ObjectId.',
    )

    const foreignProject = await request(`/api/projects/${otherProjectId}/tasks`, {
      method: 'POST',
      token: ownerToken,
      body: { title: 'Should not be created' },
    })
    assert.equal(foreignProject.status, 404)
    assert.equal(foreignProject.body.message, 'Project not found.')

    const foreignProjectTasks = await request(
      `/api/projects/${otherProjectId}/tasks`,
      { token: ownerToken },
    )
    assert.equal(foreignProjectTasks.status, 404)
  })

  await context.test('creates and lists a task under its owned project', async () => {
    const result = await request(`/api/projects/${ownProjectId}/tasks`, {
      method: 'POST',
      token: ownerToken,
      body: {
        title: '  Prepare release  ',
        description: 'Check the release checklist',
        status: 'todo',
        priority: 'high',
        dueDate: '2026-12-20',
      },
    })

    assert.equal(result.status, 201)
    assert.equal(result.body.task.title, 'Prepare release')
    assert.equal(result.body.task.owner, ownerId)
    assert.equal(result.body.task.project, ownProjectId)
    assert.equal(result.body.task.status, 'todo')
    assert.equal(result.body.task.priority, 'high')
    taskId = result.body.task._id
    createdTask = result.body.task

    const list = await request(`/api/projects/${ownProjectId}/tasks`, {
      token: ownerToken,
    })
    assert.equal(list.status, 200)
    assert.equal(list.body.tasks.length, 1)
    assert.equal(list.body.tasks[0]._id, taskId)
  })

  await context.test('rejects invalid task data and client-supplied ownership', async () => {
    for (const body of [
      {},
      { title: 'Invalid status', status: 'blocked' },
      { title: 'Invalid priority', priority: 'urgent' },
      { title: 'Invalid date', dueDate: 'not-a-date' },
      { title: 'Invalid calendar date', dueDate: '2026-02-31' },
      { title: 'Client owner', owner: ownerId },
      { title: 'Client project', project: otherProjectId },
    ]) {
      const result = await request(`/api/projects/${ownProjectId}/tasks`, {
        method: 'POST',
        token: ownerToken,
        body,
      })
      assert.equal(result.status, 400)
    }
  })

  await context.test('validates task IDs and supports retrieval and updates', async () => {
    const invalidIds = [
      request('/api/tasks/not-an-id', { token: ownerToken }),
      request('/api/tasks/not-an-id', {
        method: 'PUT',
        token: ownerToken,
        body: { title: 'Invalid ID' },
      }),
      request('/api/tasks/not-an-id', {
        method: 'DELETE',
        token: ownerToken,
      }),
    ]
    for (const result of await Promise.all(invalidIds)) {
      assert.equal(result.status, 400)
      assert.equal(result.body.message, 'Task ID must be a valid ObjectId.')
    }

    const retrieved = await request(`/api/tasks/${taskId}`, { token: ownerToken })
    assert.equal(retrieved.status, 200)
    assert.equal(retrieved.body.task._id, taskId)

    const updated = await request(`/api/tasks/${taskId}`, {
      method: 'PUT',
      token: ownerToken,
      body: {
        title: 'Release checklist',
        status: 'in-progress',
        priority: 'medium',
        description: 'Updated checklist',
      },
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.task.title, 'Release checklist')
    assert.equal(updated.body.task.status, 'in-progress')
    assert.equal(updated.body.task.priority, 'medium')
    assert.equal(updated.body.task.description, 'Updated checklist')
  })

  await context.test('restricts task access and changes to other users', async () => {
    const otherUserResponses = [
      request(`/api/tasks/${taskId}`, { token: otherUserToken }),
      request(`/api/tasks/${taskId}`, {
        method: 'PUT',
        token: otherUserToken,
        body: { title: 'Unauthorized change' },
      }),
      request(`/api/tasks/${taskId}`, {
        method: 'DELETE',
        token: otherUserToken,
      }),
    ]

    for (const result of await Promise.all(otherUserResponses)) {
      assert.equal(result.status, 404)
      assert.equal(result.body.message, 'Task not found.')
    }

    const stillOwned = await request(`/api/tasks/${taskId}`, { token: ownerToken })
    assert.equal(stillOwned.status, 200)
    assert.equal(stillOwned.body.task.title, 'Release checklist')
  })

  await context.test('checks parent project ownership for direct task access', async () => {
    const inconsistentTask = await Task.create({
      title: 'Mismatched parent fixture',
      project: otherProjectId,
      owner: ownerId,
    })
    inconsistentTaskId = inconsistentTask._id.toString()

    const responses = [
      request(`/api/tasks/${inconsistentTaskId}`, { token: ownerToken }),
      request(`/api/tasks/${inconsistentTaskId}`, {
        method: 'PUT',
        token: ownerToken,
        body: { title: 'Cannot update' },
      }),
      request(`/api/tasks/${inconsistentTaskId}`, {
        method: 'DELETE',
        token: ownerToken,
      }),
    ]

    for (const result of await Promise.all(responses)) {
      assert.equal(result.status, 404)
      assert.equal(result.body.message, 'Task not found.')
    }
  })

  await context.test('deletes the task for its owner', async () => {
    const result = await request(`/api/tasks/${taskId}`, {
      method: 'DELETE',
      token: ownerToken,
    })
    assert.equal(result.status, 204)
    assert.equal(result.body, null)

    const missingTask = await request(`/api/tasks/${taskId}`, {
      token: ownerToken,
    })
    assert.equal(missingTask.status, 404)

    const fixtureStillExists = await Task.findById(inconsistentTaskId)
    assert.ok(fixtureStillExists)
    assert.equal(createdTask.project, ownProjectId)
  })
})
