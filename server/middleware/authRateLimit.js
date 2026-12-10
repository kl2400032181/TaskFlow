const { rateLimit } = require('express-rate-limit')

function createAuthRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(_request, response) {
      return response.status(429).json({
        message: 'Too many authentication attempts. Please try again later.',
      })
    },
  })
}

module.exports = {
  loginRateLimit: createAuthRateLimit(),
  registerRateLimit: createAuthRateLimit(),
}
