const express = require('express')
const cors = require('cors')
const authRoutes = require('./routes/authRoutes')
const projectRoutes = require('./routes/projectRoutes')
const taskRoutes = require('./routes/taskRoutes')

const app = express()
const trustProxyHops = process.env.TRUST_PROXY_HOPS
if (trustProxyHops !== undefined) {
  const parsedTrustProxyHops = Number(trustProxyHops)
  if (!Number.isSafeInteger(parsedTrustProxyHops) || parsedTrustProxyHops < 1) {
    throw new Error('TRUST_PROXY_HOPS must be a positive integer.')
  }
  app.set('trust proxy', parsedTrustProxyHops)
}

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.includes(origin))
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
)
app.use(express.json({ limit: '10kb' }))

app.get('/', (_request, response) => {
  response.send('TaskFlow API is ready')
})

app.use('/api/auth', authRoutes)
app.use('/api', taskRoutes)
app.use('/api/projects', projectRoutes)

app.use((error, _request, response, _next) => {
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Request body must be valid JSON.' })
  }

  console.error(`Unhandled request error (${error.name || 'Error'}).`)
  return response.status(500).json({ message: 'Internal server error.' })
})

module.exports = app
