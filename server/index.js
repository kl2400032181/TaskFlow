const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '.env') })

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is required; server was not started.')
  process.exit(1)
}

const app = require('./app')
const connectToDatabase = require('./config/db')

const port = process.env.PORT || 5000

async function startServer() {
  try {
    await connectToDatabase()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const safeMessage = message.replace(
      /mongodb(?:\+srv)?:\/\/[^\s]+/gi,
      '[MongoDB URI redacted]',
    )
    console.error(
      `MongoDB connection failed; server was not started: ${safeMessage}`,
    )
    process.exit(1)
  }

  app.listen(port, () => {
    console.log(`TaskFlow API listening on port ${port}`)
  })
}

startServer()
