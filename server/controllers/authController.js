const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const User = require('../models/User')

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function createToken(userId) {
  return jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  })
}

async function register(request, response) {
  const { name, email, password } = request.body || {}

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return response
      .status(400)
      .json({ message: 'Name, email, and password are required.' })
  }

  const normalizedName = name.trim()
  const normalizedEmail = email.trim().toLowerCase()

  if (!normalizedName) {
    return response.status(400).json({ message: 'Name is required.' })
  }
  if (!emailPattern.test(normalizedEmail)) {
    return response.status(400).json({ message: 'A valid email is required.' })
  }
  if (password.length < 8) {
    return response
      .status(400)
      .json({ message: 'Password must be at least 8 characters.' })
  }

  try {
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password,
    })

    return response.status(201).json({
      user: user.toJSON(),
      token: createToken(user._id),
    })
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ message: 'Email is already registered.' })
    }
    if (error.name === 'ValidationError') {
      return response.status(400).json({ message: 'User details are invalid.' })
    }

    console.error(`User registration failed (${error.name || 'Error'}).`)
    return response.status(500).json({ message: 'Unable to register user.' })
  }
}

async function login(request, response) {
  const { email, password } = request.body || {}

  if (
    typeof email !== 'string' ||
    !email.trim() ||
    typeof password !== 'string' ||
    !password
  ) {
    return response
      .status(400)
      .json({ message: 'Email and password are required.' })
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
      '+password',
    )
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return response.status(401).json({ message: 'Invalid email or password.' })
    }

    return response.status(200).json({
      user: user.toJSON(),
      token: createToken(user._id),
    })
  } catch (error) {
    console.error(`User login failed (${error.name || 'Error'}).`)
    return response.status(500).json({ message: 'Unable to log in.' })
  }
}

async function getCurrentUser(request, response) {
  try {
    const user = await User.findById(request.auth.userId)
    if (!user) {
      return response.status(401).json({ message: 'User account is unavailable.' })
    }

    return response.status(200).json({ user: user.toJSON() })
  } catch (error) {
    console.error(`Authenticated user lookup failed (${error.name || 'Error'}).`)
    return response.status(500).json({ message: 'Unable to load user.' })
  }
}

module.exports = { register, login, getCurrentUser }
