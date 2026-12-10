const jwt = require('jsonwebtoken')

function authenticateToken(request, response, next) {
  const authorization = request.get('authorization')
  const [scheme, token, ...extraParts] = authorization
    ? authorization.split(' ')
    : []

  if (scheme !== 'Bearer' || !token || extraParts.length > 0) {
    return response
      .status(401)
      .json({ message: 'A Bearer token is required.' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
      return response.status(401).json({ message: 'Invalid or expired token.' })
    }

    request.auth = { userId: payload.sub }
    return next()
  } catch (_error) {
    return response.status(401).json({ message: 'Invalid or expired token.' })
  }
}

module.exports = authenticateToken
