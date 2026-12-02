// Libraries
import React, {FC, useState} from 'react'
import {connect} from 'react-redux'

// Components
import {Overlay, Sort} from '@influxdata/clockface'
import OrgSwitcherItem from 'src/pageLayout/components/OrgSwitcherItem'
import SortingHat from 'src/shared/components/sorting_hat/SortingHat'
import {SearchWidget} from 'src/shared/components/search_widget/SearchWidget'

// Types
import {AppState, Organization, ResourceType} from 'src/types'

// Selectors
import {getOrg} from 'src/organizations/selectors'
import {getAll} from 'src/resources/selectors'

interface ComponentProps {
  onClose: () => void
}

interface StateProps {
  orgs: Organization[]
  currentOrg: Organization
}

type Props = ComponentProps & StateProps

export const OrgSwitcherOverlay: FC<Props> = ({orgs, onClose, currentOrg}) => {
  const [searchTerm, setSearchTerm] = useState('')
  const normalizedSearch = searchTerm.trimStart().toLocaleLowerCase()
  const filteredOrgs = orgs.filter(org =>
    org.name.toLocaleLowerCase().includes(normalizedSearch)
  )

  return (
    <Overlay.Container maxWidth={500}>
      <Overlay.Header
        title="Switch Organizations"
        onDismiss={onClose}
        testID="switch-overlay--header"
      />
      <Overlay.Body>
        <p className="org-switcher--prompt">Choose an organization</p>
        <div className="org-switcher--search">
          <SearchWidget
            placeholderText="Search organizations"
            searchTerm={searchTerm}
            onSearch={setSearchTerm}
            testID="org-switcher--search"
          />
        </div>
        <SortingHat
          list={filteredOrgs}
          sortKey="name"
          direction={Sort.Ascending}
        >
          {sortedOrgs =>
            sortedOrgs.length ? (
              <ul className="org-switcher--list">
                {sortedOrgs.map(org => (
                  <OrgSwitcherItem
                    key={org.id}
                    orgID={org.id}
                    orgName={org.name}
                    selected={org.id === currentOrg.id}
                    onDismiss={onClose}
                  />
                ))}
              </ul>
            ) : (
              <p className="org-switcher--empty">No organizations found</p>
            )
          }
        </SortingHat>
      </Overlay.Body>
    </Overlay.Container>
  )
}

const mstp = (state: AppState) => {
  const orgs = getAll<Organization>(state, ResourceType.Orgs)
  const currentOrg = getOrg(state)

  return {
    orgs,
    currentOrg,
  }
}

export default connect<StateProps, {}, ComponentProps>(
  mstp,
  null
)(OrgSwitcherOverlay)
