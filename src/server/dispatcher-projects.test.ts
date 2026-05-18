import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  discoverDispatcherProjects,
  scoreDispatcherProject,
  updateDispatcherProjectPreference,
} from './dispatcher-projects'

const originalEnv = { ...process.env }
let tempRoot = ''

async function makeDir(...parts: Array<string>) {
  const dir = path.join(...parts)
  await fs.mkdir(dir, { recursive: true })
  return dir
}

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-'))
  process.env = { ...originalEnv }
  process.env.HERMES_HOME = path.join(tempRoot, '.hermes')
  process.env.HERMES_WEBUI_DEFAULT_WORKSPACE = path.join(tempRoot, 'active')
  delete process.env.CLAUDE_HOME
  await fs.mkdir(process.env.HERMES_HOME, { recursive: true })
  await fs.mkdir(process.env.HERMES_WEBUI_DEFAULT_WORKSPACE, {
    recursive: true,
  })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher project discovery', () => {
  it('scores strong project markers and ignores weak tsconfig-only folders', async () => {
    const root = await makeDir(tempRoot, 'projects')
    const packageApp = await makeDir(root, 'package-app')
    const pythonApp = await makeDir(root, 'python-app')
    const weakOnly = await makeDir(root, 'weak-only')
    await fs.writeFile(path.join(packageApp, 'package.json'), '{}')
    await fs.writeFile(path.join(pythonApp, 'pyproject.toml'), '[project]\n')
    await fs.writeFile(path.join(weakOnly, 'tsconfig.json'), '{}')

    const result = await discoverDispatcherProjects({
      includeDefaultRoots: false,
      roots: [{ path: root, source: 'test-root' }],
    })

    expect(result.projects.map((project) => project.path)).toContain(packageApp)
    expect(result.projects.map((project) => project.path)).toContain(pythonApp)
    expect(result.projects.map((project) => project.path)).not.toContain(weakOnly)
    expect(result.projects[0].isPrimary).toBe(true)
    expect(
      result.projects.find((project) => project.path === pythonApp)?.reasons,
    ).toContain('pyproject.toml')
  })

  it('persists pinned and hidden project preferences in Hermes profile state', async () => {
    const root = await makeDir(tempRoot, 'projects')
    const pinned = await makeDir(root, 'pinned-app')
    const hidden = await makeDir(root, 'hidden-app')
    await fs.writeFile(path.join(pinned, 'package.json'), '{}')
    await fs.writeFile(path.join(hidden, 'package.json'), '{}')

    await updateDispatcherProjectPreference({ projectId: pinned, pinned: true })
    await updateDispatcherProjectPreference({ projectId: hidden, hidden: true })

    const result = await discoverDispatcherProjects({
      includeDefaultRoots: false,
      roots: [{ path: root, source: 'test-root' }],
    })

    const pinnedProject = result.projects.find((project) => project.path === pinned)
    const hiddenProject = result.projects.find((project) => project.path === hidden)
    expect(pinnedProject?.pinned).toBe(true)
    expect(pinnedProject?.reasons).toContain('Pinned by user')
    expect(hiddenProject?.hidden).toBe(true)
    expect(result.hiddenCount).toBe(1)

    await expect(
      fs.readFile(
        path.join(
          process.env.HERMES_HOME!,
          'webui_state',
          'dispatcher',
          'project-preferences.json',
        ),
        'utf-8',
      ),
    ).resolves.toContain('pinned-app')
  })

  it('weights active and pinned projects above ordinary detected projects', () => {
    const markers = {
      hasGit: false,
      hasPackageJson: true,
      hasWorkspaceFiles: false,
      hasStrongProjectFiles: false,
      matchedMarkers: ['package.json'],
    }

    expect(
      scoreDispatcherProject({
        markers,
        source: 'test-root',
        isPrimary: true,
      }),
    ).toBeGreaterThan(
      scoreDispatcherProject({
        markers,
        source: 'test-root',
        isPrimary: false,
        pinned: true,
      }),
    )
    expect(
      scoreDispatcherProject({
        markers,
        source: 'test-root',
        isPrimary: false,
        pinned: true,
      }),
    ).toBeGreaterThan(
      scoreDispatcherProject({
        markers,
        source: 'test-root',
        isPrimary: false,
      }),
    )
  })
})
