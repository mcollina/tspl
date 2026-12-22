'use strict'

const test = require('node:test')
const assert = require('node:assert')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { join } = require('node:path')
const tspl = require('.')

test('simple test plan', async (t) => {
  const { strictEqual, end } = tspl(t)
  strictEqual(1, 1)
  end()
})

test('simple test plan failing', async (t) => {
  let _fn
  tspl({
    after (fn) {
      _fn = fn
    }
  })
  await assert.rejects(_fn, new assert.AssertionError({
    message: 'The plan was not completed',
    operator: 'fail'
  }))
})

test('simple test plan with counter', async (t) => {
  const { strictEqual, end } = tspl(t, { plan: 2 })
  strictEqual(1, 1)
  strictEqual(1, 1)
  end()
})

test('simple test plan with counter failing', async (t) => {
  const { end } = tspl(t, { plan: 2 })
  assert.throws(end, new assert.AssertionError({
    message: 'The plan for \'simple test plan with counter failing\' was not completed',
    operator: 'strictEqual',
    expected: 2,
    actual: 0
  }))
})

test('counter failing in after', async (t) => {
  let _fn
  tspl({
    after (fn) {
      _fn = fn
    }
  }, {
    plan: 2
  })
  await assert.rejects(_fn, new assert.AssertionError({
    message: 'The plan was not completed',
    operator: 'strictEqual',
    expected: 2,
    actual: 0
  }))
})

test('counter completed in after', async (t) => {
  let _fn
  const { strictEqual } = tspl({
    after (fn) {
      _fn = fn
    }
  }, {
    plan: 2
  })

  strictEqual(1, 1)
  strictEqual(1, 1)

  // no errors
  await _fn()
})

test('wait', async (t) => {
  const { strictEqual, completed } = tspl(t, { plan: 1 })

  setImmediate(() => {
    strictEqual(1, 1)
  })

  await completed
})

test('await plan', async (t) => {
  const plan = tspl(t, { plan: 1 })

  setImmediate(() => {
    plan.strictEqual(1, 1)
  })

  await plan
})

test('plan not checked in after if the test already failed', async (t) => {
  let _fn
  tspl({
    passed: false,
    after (fn) {
      _fn = fn
    }
  }, {
    plan: 2
  })

  // no errors
  await _fn()
})

test('plan checked in after if the test passed', async (t) => {
  let _fn
  tspl({
    passed: true,
    after (fn) {
      _fn = fn
    }
  }, {
    plan: 2
  })

  await assert.rejects(_fn, new assert.AssertionError({
    message: 'The plan was not completed',
    operator: 'strictEqual',
    expected: 2,
    actual: 0
  }))
})

test('a failing test still runs the after hooks registered after the plan', async (t) => {
  if (typeof t.passed !== 'boolean') {
    t.skip('t.passed is not available on this Node.js version')
    return
  }

  const child = spawn(process.execPath, [join(__dirname, 'fixtures', 'failing-with-cleanup.js')])

  let stdout = ''
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk) => { stdout += chunk })

  const timer = setTimeout(() => child.kill('SIGKILL'), 10000)
  const [code, signal] = await once(child, 'exit')
  clearTimeout(timer)

  assert.strictEqual(signal, null, 'the process must exit on its own')
  assert.strictEqual(code, 1)
  assert.match(stdout, /cleanup ran/)
  assert.match(stdout, /kaboom/)
  assert.doesNotMatch(stdout, /The plan .* was not completed/)
})
