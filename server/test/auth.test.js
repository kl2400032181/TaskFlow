const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const path = require('node:path')
const bcrypt = require('bcrypt')
const dotenv = require('dotenv')
const mongoose = require('mongoose')

dotenv.config({ path: path.join(__dirname, '..', '.env') })

const app = require('../app')
const User = require('../models/User')

const databaseName = `taskflow_auth_test_${process.pid}_${Date.now()}`
let server
let baseUrl

before(async () => {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    throw new Error('MONGO_URI and JWT_SECRET are required to run auth tests.')
  }

  await mongoose.connect(process.env.MONGO_URI, { dbName: databaseName })
  await User.init()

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
  if (body) {
    headers['content-type'] = 'application/json'
  }
  if (token) {
    headers.authorization = `Bearer ${token}`
  }

  const result = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  return { status: result.status, body: await result.json() }
}

test('authentication endpoints', async (context) => {
  const credentials = {
    name: 'TaskFlow Test User',
    email: `auth-test-${process.pid}@example.test`,
    password: 'TaskFlow-test-password-123',
  }
  let token

  await context.test('registers a user without returning a password hash', async () => {
    const result = await request('/api/auth/register', {
      method: 'POST',
      body: credentials,
    })

    assert.equal(result.status, 201)
    assert.equal(result.body.user.email, credentials.email)
    assert.equal(Object.hasOwn(result.body.user, 'password'), false)
    assert.equal(typeof result.body.token, 'string')

    const storedUser = await User.findOne({ email: credentials.email }).select(
      '+password',
    )
    assert.notEqual(storedUser.password, credentials.password)
    assert.equal(await bcrypt.compare(credentials.password, storedUser.password), true)
  })

  await context.test('rejects duplicate registration', async () => {
    const result = await request('/api/auth/register', {
      method: 'POST',
      body: credentials,
    })

    assert.equal(result.status, 409)
    assert.equal(result.body.message, 'Email is already registered.')
  })

  await context.test('allows valid login and returns a token', async () => {
    const result = await request('/api/auth/login', {
      method: 'POST',
      body: {
        email: credentials.email,
        password: credentials.password,
      },
    })

    assert.equal(result.status, 200)
    assert.equal(typeof result.body.token, 'string')
    assert.equal(Object.hasOwn(result.body.user, 'password'), false)
    token = result.body.token
  })

  await context.test('rejects invalid login credentials', async () => {
    const result = await request('/api/auth/login', {
      method: 'POST',
      body: { email: credentials.email, password: 'incorrect-password' },
    })

    assert.equal(result.status, 401)
    assert.equal(result.body.message, 'Invalid email or password.')
  })

  await context.test('rejects access to the protected route without a token', async () => {
    const result = await request('/api/auth/me')

    assert.equal(result.status, 401)
    assert.equal(result.body.message, 'A Bearer token is required.')
  })

  await context.test('accepts a valid token on the protected route', async () => {
    const result = await request('/api/auth/me', { token })

    assert.equal(result.status, 200)
    assert.equal(result.body.user.email, credentials.email)
    assert.equal(Object.hasOwn(result.body.user, 'password'), false)
  })

  await context.test('rejects an invalid token on the protected route', async () => {
    const result = await request('/api/auth/me', { token: 'invalid.token.value' })

    assert.equal(result.status, 401)
    assert.equal(result.body.message, 'Invalid or expired token.')
  })
})
