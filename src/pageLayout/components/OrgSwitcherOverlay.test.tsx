import React from 'react'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {createMemoryHistory} from 'history'
import {Router} from 'react-router-dom'

import {OrgSwitcherOverlay} from 'src/pageLayout/components/OrgSwitcherOverlay'

const orgs = [
  {id: '2', name: 'Zulu'},
  {id: '1', name: 'Alpha'},
  {id: '3', name: 'Alpine'},
]

const setup = () => {
  const history = createMemoryHistory()
  const onClose = jest.fn()

  render(
    <Router history={history}>
      <OrgSwitcherOverlay orgs={orgs} currentOrg={orgs[0]} onClose={onClose} />
    </Router>
  )

  return {history, onClose}
}

describe('OrgSwitcherOverlay', () => {
  it('filters organizations case-insensitively and restores the sorted list', async () => {
    setup()
    const search = screen.getByPlaceholderText('Search organizations')

    expect(
      within(screen.getByRole('list')).getAllByRole('listitem')
    ).toHaveLength(3)
    fireEvent.change(search, {target: {value: '  ALP'}})
    await waitFor(() =>
      expect(screen.queryByText('Zulu')).not.toBeInTheDocument()
    )
    expect(
      within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map(item => item.textContent)
    ).toEqual(['Alpha', 'Alpine'])

    fireEvent.change(search, {target: {value: 'not found'}})
    expect(
      await screen.findByText('No organizations found')
    ).toBeInTheDocument()

    fireEvent.change(search, {target: {value: ''}})
    expect(await screen.findByText('Zulu')).toBeInTheDocument()
    expect(screen.getByText('Current')).toBeInTheDocument()
  })

  it('switches to an organization selected from search results', async () => {
    const {history, onClose} = setup()

    fireEvent.change(screen.getByPlaceholderText('Search organizations'), {
      target: {value: 'alpine'},
    })
    await waitFor(() =>
      expect(screen.queryByText('Alpha')).not.toBeInTheDocument()
    )
    fireEvent.click(screen.getByText('Alpine'))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(history.location.pathname).toBe('/orgs/3')
  })
})
