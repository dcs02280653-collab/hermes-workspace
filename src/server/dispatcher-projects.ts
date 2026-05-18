import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { loadWorkspaceCatalog } from '../routes/api/workspace'
import { dispatcherStateDir } from './dispatcher-state'

export type DispatcherProjectStatus =
  | 'active'
  | 'recent'
  | 'saved'
  | 'detected'
  | 'unknown'

export type DispatcherProjectPreference = {
  projectId: string
  pinned?: boolean
  hidden?: boolean
  group?: string
  updatedAt: string
}

export type DispatcherProject = {
  id: string
  name: string
  path: string
  source: string
  status: DispatcherProjectStatus
  hasGit: boolean
  hasPackageJson: boolean
  hasWorkspaceFiles: boolean
  hasStrongProjectFiles: boolean
  score: number
  reasons: Array<string>
  notes?: string
  isPrimary?: boolean
  pinned?: boolean
  hidden?: boolean
  group?: string
}

type WorkspaceState = {
  path: string
  folderName: string
  source: string
  isValid: boolean
  workspaces: Array<{ name: string; path: string }>
  last: string
}

type ProjectMarkers = {
  hasGit: boolean
  hasPackageJson: boolean
  hasWorkspaceFiles: boolean
  hasStrongProjectFiles: boolean
  matchedMarkers: Array<string>
}

type ProjectCandidate = {
  path: string
  name: string
  source: string
  status: DispatcherProjectStatus
  isPrimary: boolean
  notes?: string
  markers: ProjectMarkers
}

type DispatcherProjectPreferencesFile = {
  version: number
  projects: Partial<Record<string, DispatcherProjectPreference>>
}

export type DiscoverDispatcherProjectsOptions = {
  includeDefaultRoots?: boolean
  roots?: Array<{ path: string; source: string }>
}

export type UpdateDispatcherProjectPreferenceInput = {
  projectId: string
  pinned?: boolean
  hidden?: boolean
  group?: string | null
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizePath(input: string): string {
  return path.resolve(input.trim())
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

async function isDirectory(filePath: string): Promise<boolean> {
  try {
    return (await fs.stat(filePath)).isDirectory()
  } catch {
    return false
  }
}

function folderNameFromPath(fullPath: string): string {
  const parts = fullPath.replace(/\\/g, '/').split('/').filter(Boolean)
  return parts.at(-1) || 'project'
}


function projectPreferencesFile(): string {
  return path.join(dispatcherStateDir(), 'project-preferences.json')
}

async function readProjectPreferences(): Promise<
  Partial<Record<string, DispatcherProjectPreference>>
> {
  try {
    const raw = await fs.readFile(projectPreferencesFile(), 'utf-8')
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    const file = parsed as Partial<DispatcherProjectPreferencesFile>
    if (file.version !== 1 || !file.projects || typeof file.projects !== 'object') {
      return {}
    }
    return file.projects
  } catch {
    return {}
  }
}

async function writeProjectPreferences(
  projects: Partial<Record<string, DispatcherProjectPreference>>,
): Promise<void> {
  await fs.mkdir(dispatcherStateDir(), { recursive: true })
  const payload: DispatcherProjectPreferencesFile = { version: 1, projects }
  await fs.writeFile(projectPreferencesFile(), JSON.stringify(payload, null, 2), 'utf-8')
}

async function detectProjectMarkers(dirPath: string): Promise<ProjectMarkers> {
  const markerChecks = await Promise.all([
    ['.git', exists(path.join(dirPath, '.git'))] as const,
    ['package.json', exists(path.join(dirPath, 'package.json'))] as const,
    ['pnpm-workspace.yaml', exists(path.join(dirPath, 'pnpm-workspace.yaml'))] as const,
    ['pyproject.toml', exists(path.join(dirPath, 'pyproject.toml'))] as const,
    ['go.mod', exists(path.join(dirPath, 'go.mod'))] as const,
    ['Cargo.toml', exists(path.join(dirPath, 'Cargo.toml'))] as const,
    ['bun.lockb', exists(path.join(dirPath, 'bun.lockb'))] as const,
    ['tsconfig.json', exists(path.join(dirPath, 'tsconfig.json'))] as const,
  ].map(async ([marker, check]) => [marker, await check] as const))

  const matchedMarkers = markerChecks
    .filter(([, matched]) => matched)
    .map(([marker]) => marker)
  const hasGit = matchedMarkers.includes('.git')
  const hasPackageJson = matchedMarkers.includes('package.json')
  const strongProjectFiles = [
    'pnpm-workspace.yaml',
    'pyproject.toml',
    'go.mod',
    'Cargo.toml',
  ]
  const hasStrongProjectFiles = matchedMarkers.some((marker) =>
    strongProjectFiles.includes(marker),
  )
  const hasWorkspaceFiles = matchedMarkers.some((marker) =>
    ['pnpm-workspace.yaml', 'pyproject.toml', 'go.mod', 'Cargo.toml', 'bun.lockb', 'tsconfig.json'].includes(marker),
  )

  return {
    hasGit,
    hasPackageJson,
    hasWorkspaceFiles,
    hasStrongProjectFiles,
    matchedMarkers,
  }
}

function shouldIncludeCandidate(markers: ProjectMarkers, source: string): boolean {
  if (source === 'workspace-state' || source === 'workspace-saved') return true
  return markers.hasGit || markers.hasPackageJson || markers.hasStrongProjectFiles
}

export function scoreDispatcherProject(input: {
  markers: ProjectMarkers
  source: string
  isPrimary: boolean
  pinned?: boolean
  hidden?: boolean
}): number {
  let score = 0
  if (input.isPrimary) score += 1000
  if (input.pinned) score += 500
  if (input.source === 'workspace-saved') score += 160
  if (input.source === 'workspace-state') score += 120
  if (input.markers.hasGit) score += 80
  if (input.markers.hasPackageJson) score += 55
  if (input.markers.hasStrongProjectFiles) score += 45
  if (input.markers.hasWorkspaceFiles) score += 20
  if (input.hidden) score -= 1000
  return score
}

function buildReasons(
  candidate: ProjectCandidate,
  preference?: DispatcherProjectPreference,
): Array<string> {
  const reasons: Array<string> = []
  if (candidate.isPrimary) reasons.push('Current workspace')
  if (candidate.source === 'workspace-saved') reasons.push('Saved workspace')
  if (candidate.markers.hasGit) reasons.push('Git repository')
  if (candidate.markers.hasPackageJson) reasons.push('package.json')
  for (const marker of candidate.markers.matchedMarkers) {
    if (marker !== '.git' && marker !== 'package.json') reasons.push(marker)
  }
  if (preference?.pinned) reasons.push('Pinned by user')
  if (preference?.hidden) reasons.push('Hidden by user')
  return Array.from(new Set(reasons))
}

function candidateToProject(
  candidate: ProjectCandidate,
  preferences: Partial<Record<string, DispatcherProjectPreference>>,
): DispatcherProject {
  const preference = preferences[candidate.path]
  const score = scoreDispatcherProject({
    markers: candidate.markers,
    source: candidate.source,
    isPrimary: candidate.isPrimary,
    pinned: preference?.pinned,
    hidden: preference?.hidden,
  })
  return {
    id: candidate.path,
    name: candidate.name,
    path: candidate.path,
    source: candidate.source,
    status: candidate.status,
    hasGit: candidate.markers.hasGit,
    hasPackageJson: candidate.markers.hasPackageJson,
    hasWorkspaceFiles: candidate.markers.hasWorkspaceFiles,
    hasStrongProjectFiles: candidate.markers.hasStrongProjectFiles,
    score,
    reasons: buildReasons(candidate, preference),
    notes: candidate.notes,
    isPrimary: candidate.isPrimary,
    pinned: Boolean(preference?.pinned),
    hidden: Boolean(preference?.hidden),
    group: preference?.group,
  }
}

async function scanRootDirectories(
  roots: Array<{ path: string; source: string }>,
  activePath: string,
): Promise<Array<ProjectCandidate>> {
  const projects: Array<ProjectCandidate> = []
  const seen = new Set<string>()

  async function addCandidate(candidatePath: string, source: string): Promise<void> {
    const normalized = normalizePath(candidatePath)
    if (seen.has(normalized)) return
    if (!(await isDirectory(normalized))) return
    const markers = await detectProjectMarkers(normalized)
    if (!shouldIncludeCandidate(markers, source)) return
    seen.add(normalized)
    const isPrimary = normalized === activePath
    projects.push({
      path: normalized,
      name: folderNameFromPath(normalized),
      source,
      status: isPrimary ? 'active' : source === 'workspace-saved' ? 'recent' : 'detected',
      markers,
      notes: isPrimary ? 'Current workspace' : undefined,
      isPrimary,
    })
  }

  for (const root of roots) {
    const rootPath = readString(root.path)
    if (!rootPath) continue
    const normalizedRoot = normalizePath(rootPath)
    if (!(await isDirectory(normalizedRoot))) continue

    const rootMarkers = await detectProjectMarkers(normalizedRoot)
    if (shouldIncludeCandidate(rootMarkers, root.source)) {
      await addCandidate(normalizedRoot, root.source)
    }

    try {
      const entries = await fs.readdir(normalizedRoot, { withFileTypes: true })
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
        await addCandidate(path.join(normalizedRoot, entry.name), root.source)
      }
    } catch {
      // Ignore unreadable roots.
    }
  }

  return projects
}

async function workspaceStateToCandidate(
  state: WorkspaceState,
): Promise<ProjectCandidate | null> {
  const activePath = readString(state.path)
  if (!activePath) return null
  const normalized = normalizePath(activePath)
  const markers = await detectProjectMarkers(normalized)
  return {
    path: normalized,
    name: readString(state.folderName) || folderNameFromPath(normalized),
    source: state.source || 'workspace-state',
    status: 'active',
    markers,
    notes: 'Workspace selection',
    isPrimary: true,
  }
}

export async function updateDispatcherProjectPreference(
  input: UpdateDispatcherProjectPreferenceInput,
): Promise<DispatcherProjectPreference> {
  const projectId = normalizePath(input.projectId)
  const preferences = await readProjectPreferences()
  const previous = preferences[projectId]
  const next: DispatcherProjectPreference = {
    projectId,
    pinned: input.pinned ?? previous?.pinned,
    hidden: input.hidden ?? previous?.hidden,
    group:
      input.group === null
        ? undefined
        : readString(input.group) || previous?.group,
    updatedAt: new Date().toISOString(),
  }

  if (!next.pinned) delete next.pinned
  if (!next.hidden) delete next.hidden
  if (!next.group) delete next.group

  if (!next.pinned && !next.hidden && !next.group) {
    delete preferences[projectId]
  } else {
    preferences[projectId] = next
  }
  await writeProjectPreferences(preferences)
  return next
}

export async function discoverDispatcherProjects(
  options: DiscoverDispatcherProjectsOptions = {},
): Promise<{
  ok: true
  checkedAt: number
  activePath: string
  projects: Array<DispatcherProject>
  hiddenCount: number
}> {
  const workspace = (await loadWorkspaceCatalog().catch(() => null)) as WorkspaceState | null
  const activePath = readString(workspace?.path) ? normalizePath(readString(workspace?.path)) : ''
  const roots = [
    { path: activePath, source: 'workspace-state' },
    ...(workspace?.workspaces ?? []).map((entry) => ({
      path: entry.path,
      source: 'workspace-saved',
    })),
    ...(options.roots ?? []),
    ...(options.includeDefaultRoots === false
      ? []
      : [
          { path: path.join(os.homedir(), 'Documents', 'Projects'), source: 'documents-projects' },
          { path: path.join(os.homedir(), 'Documents', 'Codex'), source: 'documents-codex' },
          { path: path.join(os.homedir(), 'workspace'), source: 'home-workspace' },
          { path: path.join(os.homedir(), 'work'), source: 'home-work' },
        ]),
  ]

  const candidates = await scanRootDirectories(roots, activePath)
  const workspaceProject = workspace ? await workspaceStateToCandidate(workspace) : null
  const preferences = await readProjectPreferences()
  const merged: Array<ProjectCandidate> = []
  const seen = new Set<string>()

  if (workspaceProject) {
    merged.push(workspaceProject)
    seen.add(workspaceProject.path)
  }

  for (const project of candidates) {
    if (seen.has(project.path)) continue
    seen.add(project.path)
    merged.push(project)
  }

  const projects = merged.map((candidate) =>
    candidateToProject(candidate, preferences),
  )

  projects.sort((a, b) => {
    if (a.isPrimary && !b.isPrimary) return -1
    if (!a.isPrimary && b.isPrimary) return 1
    if (a.pinned && !b.pinned) return -1
    if (!a.pinned && b.pinned) return 1
    if (a.hidden && !b.hidden) return 1
    if (!a.hidden && b.hidden) return -1
    if (a.score !== b.score) return b.score - a.score
    return a.name.localeCompare(b.name)
  })

  return {
    ok: true,
    checkedAt: Date.now(),
    activePath,
    projects,
    hiddenCount: projects.filter((project) => project.hidden).length,
  }
}
