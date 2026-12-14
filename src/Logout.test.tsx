import React from 'react'
import {render, waitFor} from '@testing-library/react'

import Logout from 'src/Logout'
import {postSignout} from 'src/client'
import {getBasepath} from 'src/utils/basepath'

jest.mock('src/client', () => ({postSignout: jest.fn()}))
jest.mock('src/utils/basepath', () => ({getBasepath: jest.fn()}))
jest.mock('react-redux', () => ({useDispatch: () => jest.fn()}))
jest.mock('src/shared/utils/featureFlag', () => ({isFlagEnabled: jest.fn()}))

describe('OSS logout', () => {
  const originalLocation = window.location

  beforeEach(() => {
    jest.clearAllMocks()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {href: ''},
    })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
  })

  it.each([
    ['', '/signin'],
    ['/influxdb', '/influxdb/signin'],
  ])('navigates to sign-in after logout with base path %s', async (base, url) => {
    ;(getBasepath as jest.Mock).mockReturnValue(base)
    ;(postSignout as jest.Mock).mockResolvedValue({status: 204})

    render(<Logout />)

    await waitFor(() => expect(window.location.href).toBe(url))
    expect(postSignout).toHaveBeenCalledTimes(1)
  })
})
