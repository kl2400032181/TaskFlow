const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const app = require('../app')

let server
let baseUrl

before(async () => {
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
})

async function postAuth(route) {
  const response = await fetch(`${baseUrl}/api/auth/${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  })
  return { status: response.status, body: await response.json() }
}

for (const route of ['login', 'register']) {
  test(`rate limits repeated ${route} requests`, async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const result = await postAuth(route)
      assert.equal(result.status, 400)
    }

    const limited = await postAuth(route)
    assert.equal(limited.status, 429)
    assert.equal(
      limited.body.message,
      'Too many authentication attempts. Please try again later.',
    )
  })
}
