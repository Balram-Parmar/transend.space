import type { BackendState } from '@src/shared/types'

type StateListener = (state: BackendState) => void

const subscribers = new Set<StateListener>()

let state: BackendState = await window.backend.getBackendState()

window.backend.onBackendState(updateFrontendState)

function updateFrontendState(newState: BackendState) {
  if (!newState) {
    console.log('New state is null in frontend')
    return
  }

  state = { ...newState }

  subscribers.forEach(listener => listener(state))
}

export function subscribe(listener: StateListener) {
  subscribers.add(listener)

  return () => {
    subscribers.delete(listener)
  }
}

export const getState = () => state