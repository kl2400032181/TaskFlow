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

const databaseName = `taskflow_projects_test_${process.pid}_${Date.now()}`
let server
let baseUrl
let ownerId
let otherUserToken
let ownerToken
let projectId

before(async () => {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    throw new Error('MONGO_URI and JWT_SECRET are required to run project tests.')
  }

  await mongoose.connect(process.env.MONGO_URI, { dbName: databaseName })
  await Promise.all([User.init(), Project.init(), Task.init()])

  const [owner, otherUser] = await User.create([
    {
      name: 'Project Owner',
      email: `project-owner-${process.pid}@example.test`,
      password: 'Project-test-password-123',
    },
    {
      name: 'Other User',
      email: `project-other-${process.pid}@example.test`,
      password: 'Project-test-password-456',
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

test('project CRUD is authenticated and owner-scoped', async (context) => {
  const validId = '507f1f77bcf86cd799439011'

  await context.test('requires authentication on every project endpoint', async () => {
    const requests = [
      request('/api/projects', { method: 'POST', body: { name: 'No token' } }),
      request('/api/projects'),
      request(`/api/projects/${validId}`),
      request(`/api/projects/${validId}`, {
        method: 'PUT',
        body: { name: 'No token' },
      }),
      request(`/api/projects/${validId}`, { method: 'DELETE' }),
    ]

    for (const result of await Promise.all(requests)) {
      assert.equal(result.status, 401)
    }
  })

  await context.test('creates and lists a project for its owner', async () => {
    const result = await request('/api/projects', {
      method: 'POST',
      token: ownerToken,
      body: {
        name: '  Project Alpha  ',
        description: 'Initial description',
        status: 'planned',
        startDate: '2026-01-10',
        dueDate: '2026-02-10',
      },
    })

    assert.equal(result.status, 201)
    assert.equal(result.body.project.name, 'Project Alpha')
    assert.equal(result.body.project.owner, ownerId)
    assert.equal(result.body.project.status, 'planned')
    projectId = result.body.project._id

    const list = await request('/api/projects', { token: ownerToken })
    assert.equal(list.status, 200)
    assert.equal(list.body.projects.length, 1)
    assert.equal(list.body.projects[0]._id, projectId)
  })

  await context.test('does not rate limit authenticated project and task operations', async () => {
    const projectLists = await Promise.all(
      Array.from({ length: 11 }, () =>
        request('/api/projects', { token: ownerToken }),
      ),
    )
    const taskLists = await Promise.all(
      Array.from({ length: 11 }, () =>
        request(`/api/projects/${projectId}/tasks`, { token: ownerToken }),
      ),
    )

    for (const result of [...projectLists, ...taskLists]) {
      assert.equal(result.status, 200)
    }
  })

  await context.test('rejects invalid project IDs', async () => {
    const requests = [
      request('/api/projects/not-an-id', { token: ownerToken }),
      request('/api/projects/not-an-id', {
        method: 'PUT',
        token: ownerToken,
        body: { name: 'Updated' },
      }),
      request('/api/projects/not-an-id', {
        method: 'DELETE',
        token: ownerToken,
      }),
    ]

    for (const result of await Promise.all(requests)) {
      assert.equal(result.status, 400)
      assert.equal(result.body.message, 'Project ID must be a valid ObjectId.')
    }
  })

  await context.test('retrieves and updates the owner’s project', async () => {
    const retrieved = await request(`/api/projects/${projectId}`, {
      token: ownerToken,
    })
    assert.equal(retrieved.status, 200)
    assert.equal(retrieved.body.project._id, projectId)

    const updated = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { description: 'Updated description', status: 'in-progress' },
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.project.description, 'Updated description')
    assert.equal(updated.body.project.status, 'in-progress')
  })

  await context.test('validates update data and prevents owner reassignment', async () => {
    const invalidStatus = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { status: 'unknown' },
    })
    assert.equal(invalidStatus.status, 400)

    const invalidDates = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { startDate: '2026-03-01', dueDate: '2026-02-01' },
    })
    assert.equal(invalidDates.status, 400)

    const ownerChange = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { owner: new mongoose.Types.ObjectId().toString() },
    })
    assert.equal(ownerChange.status, 400)
  })

  await context.test('accepts valid date boundaries and rejects invalid calendar dates', async () => {
    const validDates = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: {
        startDate: '2024-02-29T23:59:59-05:00',
        dueDate: '2024-03-01T04:59:59Z',
      },
    })
    assert.equal(validDates.status, 200)

    for (const invalidDate of [
      '2026-02-31',
      '2026-02-31T12:00:00Z',
      '2025-02-29',
      '2024-04-31T12:00:00Z',
    ]) {
      const result = await request(`/api/projects/${projectId}`, {
        method: 'PUT',
        token: ownerToken,
        body: { startDate: invalidDate, dueDate: null },
      })
      assert.equal(result.status, 400, invalidDate)
    }

    const sameBoundaryDate = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { startDate: '2024-02-29', dueDate: '2024-02-29' },
    })
    assert.equal(sameBoundaryDate.status, 200)

    const reversedDates = await request(`/api/projects/${projectId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { startDate: '2024-03-01', dueDate: '2024-02-29' },
    })
    assert.equal(reversedDates.status, 400)
    assert.equal(
      reversedDates.body.message,
      'Start date cannot be after due date.',
    )
  })

  await context.test('prevents another user from listing or accessing the project', async () => {
    const associatedTask = await Task.create({
      title: 'Owner task',
      project: projectId,
      owner: ownerId,
    })

    const list = await request('/api/projects', { token: otherUserToken })
    assert.equal(list.status, 200)
    assert.deepEqual(list.body.projects, [])

    const otherUserRequests = [
      request(`/api/projects/${projectId}`, { token: otherUserToken }),
      request(`/api/projects/${projectId}`, {
        method: 'PUT',
        token: otherUserToken,
        body: { name: 'Unauthorized update' },
      }),
      request(`/api/projects/${projectId}`, {
        method: 'DELETE',
        token: otherUserToken,
      }),
    ]

    for (const result of await Promise.all(otherUserRequests)) {
      assert.equal(result.status, 404)
      assert.equal(result.body.message, 'Project not found.')
    }

    const stillOwned = await request(`/api/projects/${projectId}`, {
      token: ownerToken,
    })
    assert.equal(stillOwned.status, 200)
    assert.equal(stillOwned.body.project.owner, ownerId)

    const stillHasTask = await Task.findById(associatedTask._id)
    assert.ok(stillHasTask)
    assert.equal(stillHasTask.owner.toString(), ownerId)
  })

  await context.test('deletes the project and its tasks for its owner', async () => {
    await Task.create([
      { title: 'Task one', project: projectId, owner: ownerId },
      { title: 'Task two', project: projectId, owner: ownerId },
    ])

    const deleted = await request(`/api/projects/${projectId}`, {
      method: 'DELETE',
      token: ownerToken,
    })
    assert.equal(deleted.status, 204)
    assert.equal(deleted.body, null)

    const missing = await request(`/api/projects/${projectId}`, {
      token: ownerToken,
    })
    assert.equal(missing.status, 404)

    const remainingTasks = await Task.countDocuments({
      project: projectId,
      owner: ownerId,
    })
    assert.equal(remainingTasks, 0)
  })
})
