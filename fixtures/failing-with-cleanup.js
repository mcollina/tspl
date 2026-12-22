'use strict'

const { test, after } = require('node:test')
const { createServer } = require('node:http')
const { once } = require('node:events')
const tspl = require('..')

test('fails before the plan is completed', async (t) => {
  const plan = tspl(t, { plan: 2 })

  const server = createServer()
  server.listen(0)
  await once(server, 'listening')

  // If this hook does not run, the server keeps the process alive.
  after(() => {
    console.log('cleanup ran')
    server.close()
  })

  plan.strictEqual(1, 1)
  throw new Error('kaboom')
})
