;(function () {
  const originalFetch = window.fetch
  let navigating = false

  window.fetch = async function (input, init) {
    const url = new URL(
      typeof input === 'string' || input instanceof URL ? input : input.url,
      window.location.href
    )
    const method = (init?.method || input.method || 'GET').toUpperCase()
    const sameOrigin = url.origin === window.location.origin

    if (
      sameOrigin &&
      url.pathname === '/influxdb/api/v2/signout' &&
      method === 'POST'
    ) {
      if (!navigating) {
        navigating = true
        window.location.assign('/influxdb/oauth/sign_out?rd=/influxdb/')
      }
      return new Promise(() => {})
    }

    const response = await originalFetch.call(this, input, init)
    if (
      sameOrigin &&
      (url.pathname.startsWith('/influxdb/api/') ||
        url.pathname === '/influxdb/query') &&
      response.status === 401 &&
      response.headers.get('X-Proxy-Auth-Required') === '1' &&
      !navigating
    ) {
      navigating = true
      window.location.reload()
    }
    return response
  }
})()
