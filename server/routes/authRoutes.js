const express = require('express')
const {
  getCurrentUser,
  login,
  register,
} = require('../controllers/authController')
const authenticateToken = require('../middleware/authMiddleware')
const {
  loginRateLimit,
  registerRateLimit,
} = require('../middleware/authRateLimit')

const router = express.Router()

router.post('/register', registerRateLimit, register)
router.post('/login', loginRateLimit, login)
router.get('/me', authenticateToken, getCurrentUser)

module.exports = router
