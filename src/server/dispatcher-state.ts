import os from 'node:os'
import path from 'node:path'

import { getActiveProfileName, readProfile } from './profiles-browser'

export function activeProfileHome(): string {
  try {
    const active = getActiveProfileName()
    return readProfile(active).path
  } catch {
    return (
      process.env.HERMES_HOME ??
      process.env.CLAUDE_HOME ??
      path.join(os.homedir(), '.hermes')
    )
  }
}

export function dispatcherStateDir(): string {
  return path.join(activeProfileHome(), 'webui_state', 'dispatcher')
}

export function dispatcherProjectsDir(): string {
  return path.join(dispatcherStateDir(), 'projects')
}

export function dispatcherMissionsDir(): string {
  return path.join(dispatcherStateDir(), 'missions')
}

export function sanitizeDispatcherId(id: string): string {
  return id.replace(/[^a-zA-Z0-9._-]/g, '_')
}

export function dispatcherMissionDir(missionId: string): string {
  return path.join(dispatcherMissionsDir(), sanitizeDispatcherId(missionId))
}
