// Libraries
import { push, RouterAction } from 'connected-react-router'
import { normalize } from 'normalizr'
import { Dispatch } from 'redux'

// APIs
import * as api from 'src/client'
import { getErrorMessage } from 'src/utils/api'

// Constants
import { CLOUD } from 'src/shared/constants'

// Actions
import {
  Action,
  addOrg,
  editOrg,
  removeOrg,
  setOrgs,
} from 'src/organizations/actions/creators'
import { notify } from 'src/shared/actions/notifications'

import {
  bucketCreateFailed,
  bucketCreateSuccess,
  orgCreateFailed,
  orgCreateSuccess,
  orgEditFailed,
  orgEditSuccess,
  orgRenameFailed,
  orgRenameSuccess,
} from 'src/shared/copy/notifications'

import { gaEvent } from 'src/cloud/utils/reporting'

import { getOrg } from 'src/organizations/selectors'

import { patchOrg } from 'src/client/unityRoutes'

// Schemas
import { arrayOfOrgs, orgSchema } from 'src/schemas'

// Types
import {
  AppThunk,
  Bucket,
  GetState,
  NotificationAction,
  Organization,
  OrgEntities,
  RemoteDataState,
} from 'src/types'

export const getOrganizations =
  () =>
  async (
    dispatch: Dispatch<Action>,
    getState: GetState
  ): Promise<Organization[]> => {
    try {
      dispatch(setOrgs(RemoteDataState.Loading))

      const pageSize = 100

      let offset = 0
      let orgs: Organization[] = []

      while (true) {
        const resp = await api.getOrgs({ 
          query: {
            limit: pageSize,
            offset,
          }
        })

        if (resp.status !== 200) {
          throw new Error(resp.data.message)
        }

        const page = resp.data.orgs || []

        orgs.push(...page)

        if (page.length < pageSize) {
          break
        }

        offset += pageSize
      }

      const organizations = normalize<Organization, OrgEntities, string[]>(
        orgs,
        arrayOfOrgs
      )

      gaEvent('cloudAppOrgIdReady', {
        identity: {
          organizationIds: organizations.result,
        },
      })

      dispatch(setOrgs(RemoteDataState.Done, organizations))

      return orgs
    } catch (error) {
      console.error(error)
      if (
        getOrg(getState())?.id &&
        error.message === 'organization not found'
      ) {
        // if we have an org in state but the API says it's not found, remove it from state
        dispatch(removeOrg(getOrg(getState()).id))
      }
      dispatch(setOrgs(RemoteDataState.Error, null))
    }
  }

export const createOrgWithBucket =
  (org: Organization, bucket: Bucket): AppThunk<Promise<void>> =>
  async (dispatch: Dispatch<Action | RouterAction | NotificationAction>) => {
    let createdOrg: Organization

    try {
      const orgResp = await api.postOrg({data: org})
      if (orgResp.status !== 201) {
        throw new Error(orgResp.data.message)
      }

      createdOrg = orgResp.data

      dispatch(notify(orgCreateSuccess()))

      const normOrg = normalize<Organization, OrgEntities, string>(
        createdOrg,
        orgSchema
      )

      dispatch(addOrg(normOrg))
      dispatch(push(`/orgs/${createdOrg.id}`))

      const bucketResp = await api.postBucket({
        data: {...bucket, orgID: createdOrg.id},
      })

      if (bucketResp.status !== 201) {
        throw new Error(bucketResp.data.message)
      }

      dispatch(notify(bucketCreateSuccess()))
    } catch (error) {
      console.error(error)

      if (!createdOrg) {
        dispatch(notify(orgCreateFailed()))
      }
      const message = getErrorMessage(error)
      dispatch(notify(bucketCreateFailed(message)))
    }
  }

export const createOrg =
  (org: Organization) =>
  async (
    dispatch: Dispatch<Action | RouterAction | NotificationAction>
  ): Promise<void> => {
    try {
      const resp = await api.postOrg({data: org})

      if (resp.status !== 201) {
        throw new Error(resp.data.message)
      }

      const createdOrg = resp.data
      const normOrg = normalize<Organization, OrgEntities, string>(
        createdOrg,
        orgSchema
      )

      dispatch(addOrg(normOrg))
      dispatch(push(`/orgs/${createdOrg.id}`))

      dispatch(notify(orgCreateSuccess()))
    } catch (e) {
      console.error(e)
      dispatch(notify(orgCreateFailed()))
    }
  }

export const deleteOrg =
  (org: Organization) =>
  async (dispatch: Dispatch<Action>): Promise<void> => {
    try {
      const resp = await api.deleteOrg({orgID: org.id})

      if (resp.status !== 204) {
        throw new Error(resp.data.message)
      }

      dispatch(removeOrg(org.id))
    } catch (e) {
      console.error(e)
    }
  }

export const updateOrg =
  (org: Organization) =>
  async (dispatch: Dispatch<Action | NotificationAction>) => {
    try {
      const resp = await api.patchOrg({orgID: org.id, data: org})

      if (resp.status !== 200) {
        throw new Error(resp.data.message)
      }

      const updatedOrg = resp.data
      const normOrg = normalize<Organization, OrgEntities, string>(
        updatedOrg,
        orgSchema
      )

      dispatch(editOrg(normOrg))

      dispatch(notify(orgEditSuccess()))
    } catch (error) {
      dispatch(notify(orgEditFailed()))
      console.error(error)
    }
  }

export const renameOrg =
  (originalName: string, org: Organization): AppThunk<Promise<void>> =>
  async (dispatch: Dispatch<Action | NotificationAction>) => {
    try {
      const resp = CLOUD
        ? await patchOrg({
            orgId: org.id,
            data: {name: org.name, description: org.description},
          })
        : await api.patchOrg({
            orgID: org.id,
            data: org,
          })

      if (resp.status !== 200) {
        throw new Error(resp.data.message)
      }
      const updatedOrg = resp.data

      const normOrg = normalize<Organization, OrgEntities, string>(
        updatedOrg,
        orgSchema
      )

      dispatch(editOrg(normOrg))
      dispatch(notify(orgRenameSuccess(updatedOrg.name)))
    } catch (error) {
      dispatch(notify(orgRenameFailed(originalName)))
      console.error(error)
    }
  }
