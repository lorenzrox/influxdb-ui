const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')

const script = fs.readFileSync(path.join(__dirname, 'proxy-auth.js'), 'utf8')

function setup(response) {
  const calls = []
  const window = {
    location: {
      href: 'http://localhost:18080/influxdb/',
      origin: 'http://localhost:18080',
      assign: url => calls.push(['assign', url]),
      reload: () => calls.push(['reload']),
    },
    fetch: async (...args) => {
      calls.push(['fetch', ...args])
      return response
    },
  }
  vm.runInNewContext(script, {window, URL})
  return {window, calls}
}

function response(status, marked = false) {
  return {
    status,
    headers: {
      get: name =>
        name === 'X-Proxy-Auth-Required' && marked ? '1' : null,
    },
  }
}

test('logout navigates to the proxy without issuing an API request', () => {
  const {window, calls} = setup(response(204))
  window.fetch({url: '/influxdb/api/v2/signout', method: 'POST'})
  window.fetch('/influxdb/api/v2/signout', {method: 'POST'})
  assert.deepEqual(calls, [
    ['assign', '/influxdb/oauth/sign_out?rd=/influxdb/'],
  ])
})

test('a marked proxy 401 reloads once and preserves the response', async () => {
  const result = response(401, true)
  const {window, calls} = setup(result)
  assert.equal(await window.fetch('/influxdb/api/v2/me'), result)
  assert.equal(await window.fetch('/influxdb/query'), result)
  assert.equal(calls.filter(call => call[0] === 'reload').length, 1)
})

test('unmarked, non-API and cross-origin responses do not reload', async () => {
  const unmarked = setup(response(401))
  await unmarked.window.fetch('/influxdb/api/v2/me')
  assert.equal(unmarked.calls.length, 1)

  const marked = setup(response(401, true))
  await marked.window.fetch('/influxdb/asset.js')
  await marked.window.fetch('http://other.example/influxdb/api/v2/me')
  await marked.window.fetch('http://other.example/influxdb/api/v2/signout', {
    method: 'POST',
  })
  assert.equal(marked.calls.length, 3)

  const successful = setup(response(200, true))
  await successful.window.fetch('/influxdb/api/v2/me')
  assert.equal(successful.calls.length, 1)
})
