import React, {useContext} from 'react'
import {fireEvent, render, screen} from '@testing-library/react'

import {QueryContext, QueryProvider, QueryScope} from './context'

let mockAPIBasePath = '/'

jest.mock('src/shared/constants', () => {
  const constants = {...jest.requireActual('src/shared/constants')}
  Object.defineProperty(constants, 'API_BASE_PATH', {
    get: () => mockAPIBasePath,
  })
  return constants
})
jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: () => jest.fn(),
  useSelector: () => ({id: 'current-org'}),
}))
jest.mock('src/flows', () => ({PROJECT_NAME: 'notebooks'}))
jest.mock('src/shared/contexts/query/preprocessing', () => ({
  simplify: jest.fn(),
  updateWindowPeriod: jest.fn(),
  sqlAsFlux: jest.fn(),
}))

const QueryButton = ({scope}: {scope?: QueryScope}) => {
  const {basic} = useContext(QueryContext)
  return (
    <button onClick={() => basic('from(bucket: "data")', scope)}>Run</button>
  )
}

describe('Flux query endpoint', () => {
  beforeEach(() => {
    mockAPIBasePath = '/'
    ;(global.fetch as jest.Mock).mockClear()
    ;(global.fetch as jest.Mock).mockResolvedValue({
      status: 400,
      text: () => Promise.resolve('{"message":"query failed"}'),
    })
  })

  it.each([
    ['', undefined, `${window.location.origin}/api/v2/query?orgID=current-org`],
    [
      '/',
      undefined,
      `${window.location.origin}/api/v2/query?orgID=current-org`,
    ],
    [
      '/influxdb/',
      undefined,
      `${window.location.origin}/influxdb/api/v2/query?orgID=current-org`,
    ],
    [
      '/influxdb/',
      {region: window.location.origin},
      `${window.location.origin}/influxdb/api/v2/query?orgID=current-org`,
    ],
    [
      '/separate-api/',
      {region: window.location.origin},
      `${window.location.origin}/separate-api/api/v2/query?orgID=current-org`,
    ],
  ])(
    'uses the configured API prefix %s for the local region',
    (prefix, scope, expected) => {
      mockAPIBasePath = prefix
      render(
        <QueryProvider>
          <QueryButton scope={scope} />
        </QueryProvider>
      )

      fireEvent.click(screen.getByText('Run'))
      expect(global.fetch).toHaveBeenCalledWith(
        expected,
        expect.objectContaining({method: 'POST'})
      )
    }
  )

  it('keeps the external region, organization and token override', () => {
    mockAPIBasePath = '/influxdb/'
    render(
      <QueryProvider>
        <QueryButton
          scope={{
            region: 'https://other.example/region',
            org: 'other org',
            token: 'test-token',
          }}
        />
      </QueryProvider>
    )

    fireEvent.click(screen.getByText('Run'))
    expect(global.fetch).toHaveBeenCalledWith(
      'https://other.example/region/api/v2/query?orgID=other+org',
      expect.objectContaining({
        headers: expect.objectContaining({Authorization: 'Token test-token'}),
      })
    )
  })
})
