describe('download service worker', () => {
  it.each([
    ['/influxdb/api/v2/query', 'application/json', '*/*'],
    ['/influxdb/query', 'application/json', '*/*'],
    [
      '/influxdb/api/v2private/query',
      'application/sql',
      'text/csv;format=annotated',
    ],
  ])('intercepts a download at %s', async (path, contentType, accept) => {
    let handleFetch: (event: any) => void
    const listen = jest
      .spyOn(self, 'addEventListener')
      .mockImplementation((type, handler) => {
        if (type === 'fetch') {
          handleFetch = handler as (event: any) => void
        }
      })
    jest.isolateModules(() => require('./downloadHelper'))
    listen.mockRestore()

    const request = new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
      },
    })
    request.formData = jest.fn().mockResolvedValue(new Map([['data', 'query']]))
    let response: Promise<Response>
    const respondWith = jest.fn(value => {
      response = value
    })
    ;(global.fetch as jest.Mock).mockResolvedValue(new Response())
    handleFetch({request, respondWith})
    await response

    const forwarded = (global.fetch as jest.Mock).mock.calls[0][0] as Request
    expect(forwarded.headers.get('Content-Type')).toBe(contentType)
    expect(forwarded.headers.get('Accept')).toBe(accept)
    expect(forwarded.headers.get('Prefer')).toBe('return-download')
  })
})
