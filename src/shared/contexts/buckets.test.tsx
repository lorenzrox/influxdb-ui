import React, {useContext} from 'react'
import {fireEvent, render, screen, waitFor} from '@testing-library/react'

import {BucketContext, BucketProvider, ExtendedBucket} from './buckets'
import {QueryScope} from 'src/shared/contexts/query'

let mockAPIBasePath = '/'
let mockBucketCache = {}
const mockDispatch = jest.fn()

jest.mock('src/shared/constants', () => {
  const constants = {...jest.requireActual('src/shared/constants')}
  Object.defineProperty(constants, 'API_BASE_PATH', {
    get: () => mockAPIBasePath,
  })
  return constants
})
jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: () => mockDispatch,
}))
jest.mock('src/flows/context/pipe', () => ({
  PipeContext: require('react').createContext({data: {}}),
}))
jest.mock('use-local-storage-state', () => ({
  createLocalStorageStateHook: () => () => [mockBucketCache, jest.fn()],
}))

const CreateBucket = () => {
  const {createBucket} = useContext(BucketContext)
  return (
    <button
      onClick={() =>
        createBucket({
          name: 'bucket',
          schemas: [{name: 'measurement'}],
        } as ExtendedBucket)
      }
    >
      Create
    </button>
  )
}

describe('bucket API prefix', () => {
  beforeEach(() => {
    mockAPIBasePath = '/influxdb/'
    mockDispatch.mockClear()
    ;(global.fetch as jest.Mock).mockReset()
    ;(global.fetch as jest.Mock).mockImplementation((url, options) => {
      if (options.method === 'GET') {
        return Promise.resolve({json: () => Promise.resolve({buckets: []})})
      }
      if (url.endsWith('/schema/measurements')) {
        return Promise.resolve({status: 201})
      }
      return Promise.resolve({
        json: () =>
          Promise.resolve({id: 'bucket-id', name: 'bucket', type: 'user'}),
      })
    })
  })

  it.each([
    [
      '/influxdb/',
      window.location.origin,
      `${window.location.origin}/influxdb/`,
    ],
    ['/api-prefix/', undefined, `${window.location.origin}/api-prefix/`],
    ['/', window.location.origin, `${window.location.origin}/`],
    [
      '/influxdb/',
      'https://other.example/region',
      'https://other.example/region/',
    ],
  ])(
    'uses %s for bucket requests in region %s',
    async (prefix, region, base) => {
      mockAPIBasePath = prefix
      const scope: QueryScope = {org: 'org-id', region, token: 'test-token'}
      mockBucketCache = {
        [`${region};;<org-id>`]: {
          buckets: [
            {id: 'system', name: 'system', type: 'system'},
            {id: 'user', name: 'user', type: 'user'},
          ],
        },
      }

      render(
        <BucketProvider scope={scope}>
          <CreateBucket />
        </BucketProvider>
      )

      await waitFor(() =>
        expect(global.fetch).toHaveBeenCalledWith(
          `${base}api/v2/buckets?limit=100&orgID=org-id`,
          expect.objectContaining({
            method: 'GET',
            headers: expect.objectContaining({
              Authorization: 'Token test-token',
            }),
          })
        )
      )

      fireEvent.click(screen.getByText('Create'))
      await waitFor(() =>
        expect(global.fetch).toHaveBeenCalledWith(
          `${base}api/v2/buckets/bucket-id/schema/measurements`,
          expect.objectContaining({method: 'POST'})
        )
      )
      expect(global.fetch).toHaveBeenCalledWith(
        `${base}api/v2/buckets`,
        expect.objectContaining({method: 'POST'})
      )
    }
  )
})
