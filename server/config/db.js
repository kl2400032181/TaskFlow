const mongoose = require('mongoose')

async function connectToDatabase() {
  const mongoUri = process.env.MONGO_URI

  if (!mongoUri) {
    throw new Error('MONGO_URI is required. Set it in server/.env.')
  }

  await mongoose.connect(mongoUri)
  console.log('Connected to MongoDB.')
}

module.exports = connectToDatabase
