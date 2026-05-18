import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  AgentActivity,
  DispatcherHeader,
  ExecutionTrace,
  MissionInput,
  MissionInspector,
  MissionStats,
  ProjectRail,
} from './dispatcher-components'
import {
  PROJECT_SELECTION_EMPTY_GRACE_MS,
  agentStatusToRunStatus,
  buildApprovalRequests,
  buildDefaultPlan,
  buildMissionAgents,
  buildMissionEvents,
  countActiveAgents,
  countBlockedAgents,
  countDoneAgents,
  makeMissionId,
  makeStableId,
  needsUserIntervention,
  persistMissionState,
  projectPriority,
  readStoredMissionId,
  readStoredProjectId,
  recordToMissionState,
  runsToMissionAgents,
  selectDefaultProjectId,
  storeMissionId,
  storeProjectId,
} from './dispatcher-utils'
import type {
  AdapterActionKind,
  ApprovalRequest,
  ConductorResponse,
  DispatcherAdaptersResponse,
  DispatcherApprovalDecisionResponse,
  DispatcherExtendedRunsResponse,
  DispatcherMissionDetailResponse,
  DispatcherMissionPersistResponse,
  DispatcherMissionsResponse,
  DispatcherMvpRunsResponse,
  DispatcherProject,
  DispatcherProjectsResponse,
  DispatcherSingleRunResponse,
  MissionState,
  RoomActionPayload,
} from './dispatcher-types'

export function DispatcherScreen() {
  const queryClient = useQueryClient()
  const [objective, setObjective] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [customPath, setCustomPath] = useState('')
  const [customName, setCustomName] = useState('')
  const [showHiddenProjects, setShowHiddenProjects] = useState(false)
  const [selectedMissionId, setSelectedMissionId] = useState('')
  const [mission, setMission] = useState<MissionState | null>(null)
  const [projectSelectionGraceElapsed, setProjectSelectionGraceElapsed] =
    useState(false)
  const [approvalMessage, setApprovalMessage] = useState('')
  const [adapterActionMessage, setAdapterActionMessage] = useState('')
  const [roomActionMessage, setRoomActionMessage] = useState('')
  const projectsQuery = useQuery({
    queryKey: ['dispatcher', 'projects'],
    queryFn: async (): Promise<DispatcherProjectsResponse> => {
      const res = await fetch('/api/dispatcher-projects', { cache: 'no-store' })
      if (!res.ok) throw new Error(`projects ${res.status}`)
      return (await res.json()) as DispatcherProjectsResponse
    },
    staleTime: 20_000,
  })

  const missionsQuery = useQuery({
    queryKey: ['dispatcher', 'missions'],
    queryFn: async (): Promise<DispatcherMissionsResponse> => {
      const res = await fetch('/api/dispatcher-missions?limit=30', {
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`missions ${res.status}`)
      return (await res.json()) as DispatcherMissionsResponse
    },
    staleTime: 10_000,
  })

  const missionDetailQuery = useQuery({
    queryKey: ['dispatcher', 'mission', selectedMissionId],
    enabled: Boolean(selectedMissionId),
    queryFn: async (): Promise<DispatcherMissionDetailResponse> => {
      const res = await fetch(
        `/api/dispatcher-missions/${encodeURIComponent(selectedMissionId)}`,
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error(`mission ${res.status}`)
      return (await res.json()) as DispatcherMissionDetailResponse
    },
    staleTime: 5_000,
  })

  const adaptersQuery = useQuery({
    queryKey: ['dispatcher', 'adapters'],
    queryFn: async (): Promise<DispatcherAdaptersResponse> => {
      const res = await fetch('/api/dispatcher/adapters', { cache: 'no-store' })
      if (!res.ok) throw new Error(`adapters ${res.status}`)
      return (await res.json()) as DispatcherAdaptersResponse
    },
    staleTime: 30_000,
  })

  const projects = projectsQuery.data?.projects ?? []
  const visibleProjects = useMemo(() => {
    const base = showHiddenProjects
      ? projects
      : projects.filter((project) => !project.hidden)
    return [...base].sort((a, b) => projectPriority(b) - projectPriority(a))
  }, [projects, showHiddenProjects])

  const missionSummaries = missionsQuery.data?.missions ?? []
  const adapters = adaptersQuery.data?.adapters ?? []
  const projectsLoading = projectsQuery.isLoading || projectsQuery.isFetching
  const projectSelectionPending =
    !selectedProjectId && projectsLoading && !projectSelectionGraceElapsed

  useEffect(() => {
    if (selectedMissionId || missionSummaries.length === 0) return
    const saved = readStoredMissionId()
    const next =
      (saved && missionSummaries.find((item) => item.id === saved)?.id) ||
      missionSummaries[0]?.id ||
      ''
    if (next) setSelectedMissionId(next)
  }, [missionSummaries, selectedMissionId])

  useEffect(() => {
    const record = missionDetailQuery.data?.record
    if (!record) return
    setMission(recordToMissionState(record))
  }, [missionDetailQuery.data?.record])

  useEffect(() => {
    if (!selectedMissionId) return
    storeMissionId(selectedMissionId)
  }, [selectedMissionId])

  useEffect(() => {
    if (selectedProjectId) return
    const saved = readStoredProjectId()
    const next = selectDefaultProjectId(visibleProjects, saved)
    if (next) setSelectedProjectId(next)
  }, [selectedProjectId, visibleProjects])

  useEffect(() => {
    if (selectedProjectId || projectSelectionGraceElapsed) return undefined
    const timer = window.setTimeout(
      () => setProjectSelectionGraceElapsed(true),
      PROJECT_SELECTION_EMPTY_GRACE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [projectSelectionGraceElapsed, selectedProjectId])

  const selectedProject = useMemo(
    (): DispatcherProject | undefined =>
      visibleProjects.find((project) => project.id === selectedProjectId) ??
      visibleProjects.at(0),
    [selectedProjectId, visibleProjects],
  )
  const missionProjectLabel = projectSelectionPending
    ? '正在识别项目…'
    : selectedProject?.name || '未选择项目'
  const missionProjectPathLabel = projectSelectionPending
    ? '正在加载最近项目与代码仓库'
    : selectedProject?.path || '请选择一个项目开始'

  useEffect(() => {
    if (!selectedProjectId) return
    storeProjectId(selectedProjectId)
  }, [selectedProjectId])

  useEffect(() => {
    if (!selectedProjectId) return
    if (visibleProjects.some((project) => project.id === selectedProjectId))
      return
    setSelectedProjectId(visibleProjects[0]?.id || '')
  }, [selectedProjectId, visibleProjects])

  const filteredProjects = useMemo(() => {
    const text = projectFilter.trim().toLowerCase()
    if (!text) return visibleProjects
    return visibleProjects.filter((project) => {
      const blob =
        `${project.name} ${project.path} ${project.source} ${(project.reasons ?? []).join(' ')}`.toLowerCase()
      return blob.includes(text)
    })
  }, [projectFilter, visibleProjects])

  const currentProjectMissions = useMemo(
    () =>
      missionSummaries
        .filter(
          (item) => !selectedProjectId || item.projectId === selectedProjectId,
        )
        .slice(0, 6),
    [missionSummaries, selectedProjectId],
  )

  const activeAgentCount = mission ? countActiveAgents(mission.agents) : 0
  const blockedAgentCount = mission ? countBlockedAgents(mission.agents) : 0
  const doneAgentCount = mission ? countDoneAgents(mission.agents) : 0
  const evidenceCount = mission?.evidence?.length ?? 0
  const runCount = mission?.runs?.length ?? mission?.agents.length ?? 0
  const interventionNeeded = needsUserIntervention(mission)
  const approvalRequests = useMemo(() => buildApprovalRequests(mission), [mission])
  const missionRoom =
    missionDetailQuery.data?.record?.summary.id === mission?.id
      ? missionDetailQuery.data?.room ?? null
      : null

  const projectPreferenceMutation = useMutation({
    mutationFn: async (input: {
      projectId: string
      pinned?: boolean
      hidden?: boolean
      group?: string | null
    }) => {
      const res = await fetch('/api/dispatcher-projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text || `preference ${res.status}`)
      return text
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['dispatcher', 'projects'],
      })
    },
  })

  const createProjectMutation = useMutation({
    mutationFn: async () => {
      const path = customPath.trim()
      const name = customName.trim()
      if (!path) throw new Error('project path required')
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, name: name || undefined }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text || `workspace ${res.status}`)
      return text
    },
    onSuccess: async () => {
      setCustomPath('')
      setCustomName('')
      await queryClient.invalidateQueries({
        queryKey: ['dispatcher', 'projects'],
      })
    },
  })

  const applyMission = (next: MissionState) => {
    setMission(next)
    setSelectedMissionId(next.id)
    storeMissionId(next.id)
    void persistMissionState(next)
      .then(() =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: ['dispatcher', 'missions'] }),
          queryClient.invalidateQueries({
            queryKey: ['dispatcher', 'mission', next.id],
          }),
        ]),
      )
      .catch(() => {
        // Mission persistence is recovery support; do not block the live dispatch UI on transient write errors.
      })
  }

  const approvalDecisionMutation = useMutation({
    mutationFn: async (input: {
      request: ApprovalRequest
      decision: 'approved' | 'denied'
    }) => {
      const res = await fetch(
        `/api/dispatcher/approvals/${encodeURIComponent(input.request.id)}/decide`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            missionId: input.request.missionId,
            runId: input.request.runId,
            adapterId: input.request.adapterId,
            action: input.request.action,
            decision: input.decision,
          }),
        },
      )
      const body = (await res.json().catch(() => ({}))) as DispatcherApprovalDecisionResponse
      if (!res.ok || !body.ok || !body.record) {
        throw new Error(body.error || `approval ${res.status}`)
      }
      return body
    },
    onSuccess: async (body) => {
      const record = body.record
      if (!record) return
      setMission(recordToMissionState(record))
      setSelectedMissionId(record.summary.id)
      setApprovalMessage(body.approval?.summary || '审批已记录')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dispatcher', 'missions'] }),
        queryClient.invalidateQueries({
          queryKey: ['dispatcher', 'mission', record.summary.id],
        }),
      ])
    },
    onError: (error) => {
      setApprovalMessage(error instanceof Error ? error.message : String(error))
    },
  })

  const roomActionMutation = useMutation({
    mutationFn: async (payload: RoomActionPayload) => {
      if (!mission) throw new Error('请先开始或恢复一个 Mission')
      const res = await fetch(
        `/api/dispatcher-missions/${encodeURIComponent(mission.id)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      const body = (await res.json().catch(() => ({}))) as DispatcherMissionDetailResponse
      if (!res.ok || !body.ok || !body.record) {
        throw new Error(body.error || `room action ${res.status}`)
      }
      return body
    },
    onSuccess: async (body) => {
      const record = body.record
      if (!record) return
      setMission(recordToMissionState(record))
      setSelectedMissionId(record.summary.id)
      setRoomActionMessage('Room action 已写回 Mission evidence')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dispatcher', 'missions'] }),
        queryClient.invalidateQueries({
          queryKey: ['dispatcher', 'mission', record.summary.id],
        }),
      ])
    },
    onError: (error) => {
      setRoomActionMessage(error instanceof Error ? error.message : String(error))
    },
  })

  const adapterActionMutation = useMutation({
    mutationFn: async (kind: AdapterActionKind) => {
      if (!mission) throw new Error('请先开始或恢复一个 Mission')
      const body = {
        missionId: mission.id,
        objective: mission.objective,
        projectId: mission.projectId,
        projectName: mission.projectName,
        projectPath: mission.projectPath,
      }
      if (kind === 'codex-goal-draft') {
        const res = await fetch('/api/dispatcher/codex-goal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            approved: false,
            missionId: mission.id,
            mode: 'semi-auto',
            objective: mission.objective,
            projectPath: mission.projectPath,
          }),
        })
        const data = (await res.json().catch(() => ({}))) as DispatcherSingleRunResponse
        if (!res.ok || !data.ok || !data.run || !data.evidence) {
          throw new Error(data.error || `codex-goal ${res.status}`)
        }
        return { evidence: [data.evidence], kind, runs: [data.run] }
      }
      if (kind === 'terminal-readonly-check') {
        const res = await fetch('/api/dispatcher/mvp-runs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        const data = (await res.json().catch(() => ({}))) as DispatcherMvpRunsResponse
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `mvp-runs ${res.status}`)
        }
        return {
          evidence: (data.evidence ?? []).filter(
            (item) => item.metadata?.adapterId === 'terminal',
          ),
          kind,
          runs: (data.runs ?? []).filter((run) => run.adapterId === 'terminal'),
        }
      }
      if (kind === 'browser-smoke') {
        const res = await fetch('/api/dispatcher/browser-smoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            missionId: mission.id,
            url: `${window.location.origin}/dispatcher`,
          }),
        })
        const data = (await res.json().catch(() => ({}))) as DispatcherSingleRunResponse
        if (!res.ok || !data.ok || !data.run || !data.evidence) {
          throw new Error(data.error || `browser-smoke ${res.status}`)
        }
        return { evidence: [data.evidence], kind, runs: [data.run] }
      }
      const res = await fetch('/api/dispatcher/extended-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = (await res.json().catch(() => ({}))) as DispatcherExtendedRunsResponse
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `extended-runs ${res.status}`)
      }
      return {
        evidence: (data.evidence ?? []).filter(
          (item) => item.metadata?.adapterId === 'finder',
        ),
        kind,
        runs: (data.runs ?? []).filter((run) => run.adapterId === 'finder'),
      }
    },
    onSuccess: async ({ evidence, kind, runs }) => {
      if (!mission) return
      const actionLabel: Record<AdapterActionKind, string> = {
        'browser-smoke': 'Browser smoke 已写入证据',
        'codex-goal-draft': 'Codex goal draft 已进入审批链',
        'finder-reveal': 'Finder 定位已记录',
        'terminal-readonly-check': 'Terminal 只读检查已记录',
      }
      setAdapterActionMessage(actionLabel[kind])
      const updatedAt = new Date().toISOString()
      const nextRuns = Array.from(
        new Map(
          [...(mission.runs ?? []), ...runs].map((run) => [run.id, run]),
        ).values(),
      )
      const nextEvidence = Array.from(
        new Map(
          [...(mission.evidence ?? []), ...evidence].map((item) => [
            item.id,
            item,
          ]),
        ).values(),
      )
      const nextMission: MissionState = {
        ...mission,
        agents: runsToMissionAgents(nextRuns),
        evidence: nextEvidence,
        runs: nextRuns,
        status: nextRuns.some((run) => run.status === 'blocked')
          ? 'blocked'
          : mission.status,
        updatedAt,
      }
      setMission(nextMission)
      await persistMissionState(nextMission)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dispatcher', 'missions'] }),
        queryClient.invalidateQueries({
          queryKey: ['dispatcher', 'mission', nextMission.id],
        }),
      ])
    },
    onError: (error) => {
      setAdapterActionMessage(error instanceof Error ? error.message : String(error))
    },
  })

  const dispatchMutation = useMutation({
    mutationFn: async () => {
      const project = selectedProject
      const trimmedObjective = objective.trim()
      if (!project) throw new Error('请选择一个项目')
      if (!trimmedObjective) throw new Error('请输入任务目标')
      const now = new Date().toISOString()

      const draft: MissionState = {
        id: makeMissionId(project, trimmedObjective),
        projectId: project.id,
        title: `Mission · ${project.name}`,
        projectName: project.name,
        projectPath: project.path,
        objective: trimmedObjective,
        status: 'dispatching',
        plan: buildDefaultPlan(),
        agents: [
          {
            id: 'hermes',
            name: 'Hermes',
            status: 'Running',
            task: '分析任务并生成调度计划',
            evidence: 'Dispatch requested',
            source: 'system',
          },
        ],
        events: [
          {
            id: `queued-${makeStableId(project.id, trimmedObjective, now)}`,
            at: now,
            type: 'received',
            title: 'Queued',
            detail: `Project: ${project.name}`,
            data: { projectId: project.id },
          },
        ],
        createdAt: now,
        updatedAt: now,
      }
      applyMission(draft)

      const res = await fetch('/api/conductor-spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: trimmedObjective,
          projectsDir: project.path,
          maxParallel: 3,
          supervised: false,
        }),
      })
      const data = (await res.json()) as ConductorResponse
      if (!res.ok || data.error || !data.ok) {
        throw new Error(data.error || `dispatch ${res.status}`)
      }
      const mvpRes = await fetch('/api/dispatcher/mvp-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: draft.id,
          objective: trimmedObjective,
          projectId: project.id,
          projectName: project.name,
          projectPath: project.path,
        }),
      }).catch(() => null)
      const mvp = mvpRes?.ok
        ? ((await mvpRes.json()) as DispatcherMvpRunsResponse)
        : ({
            ok: false,
            runs: [],
            evidence: [],
          } satisfies DispatcherMvpRunsResponse)
      const extendedRes = await fetch('/api/dispatcher/extended-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: draft.id,
          objective: trimmedObjective,
          projectId: project.id,
          projectName: project.name,
          projectPath: project.path,
        }),
      }).catch(() => null)
      const extended = extendedRes?.ok
        ? ((await extendedRes.json()) as DispatcherExtendedRunsResponse)
        : ({
            ok: false,
            runs: [],
            evidence: [],
          } satisfies DispatcherExtendedRunsResponse)
      return { data, draft, extended, mvp }
    },
    onSuccess: ({ data, draft, extended, mvp }) => {
      const project = selectedProject
      const now = new Date().toISOString()
      const conductorAgents = buildMissionAgents(data)
      const adapterRuns = [...(mvp.runs ?? []), ...(extended.runs ?? [])]
      const adapterAgents = runsToMissionAgents(adapterRuns)
      const next: MissionState = {
        id: draft.id,
        projectId: draft.projectId,
        title: data.jobName || `Mission · ${project?.name || 'Project'}`,
        projectName: project?.name || '',
        projectPath: project?.path || '',
        objective: objective.trim(),
        status:
          data.mission?.status === 'blocked'
            ? 'blocked'
            : data.mission?.status === 'completed'
              ? 'done'
              : 'running',
        mode: data.mode,
        missionId: data.missionId,
        plan: buildDefaultPlan(),
        agents: [...conductorAgents, ...adapterAgents],
        events: buildMissionEvents(objective.trim(), data),
        runs: [
          ...conductorAgents.map((agent) => ({
            id: `${draft.id}-${agent.id}`,
            adapterId: agent.source || agent.id,
            label: agent.name,
            status: agentStatusToRunStatus(agent.status),
            task: agent.task,
            rationale: agent.evidence,
            evidence: agent.evidence,
            updatedAt: now,
          })),
          ...adapterRuns,
        ],
        evidence: [...(mvp.evidence ?? []), ...(extended.evidence ?? [])],
        result:
          data.mission?.lines?.slice(-8).join('\n') || 'Dispatch accepted',
        createdAt: draft.createdAt,
        updatedAt: now,
      }
      applyMission(next)
    },
    onError: (error) => {
      const now = new Date().toISOString()
      setMission((current) => {
        const fallbackProject = selectedProject
        const next: MissionState = current
          ? {
              ...current,
              status: 'failed',
              error: error instanceof Error ? error.message : String(error),
              updatedAt: now,
            }
          : {
              id: fallbackProject
                ? makeMissionId(fallbackProject, objective.trim() || 'failed')
                : `mission-${Date.now()}`,
              projectId: fallbackProject?.id || 'unknown',
              title: 'Mission',
              projectName: fallbackProject?.name || '',
              projectPath: fallbackProject?.path || '',
              objective: objective.trim(),
              status: 'failed',
              plan: buildDefaultPlan(),
              agents: [],
              events: [],
              error: error instanceof Error ? error.message : String(error),
              createdAt: now,
              updatedAt: now,
            }
        void persistMissionState(next)
          .then(() =>
            Promise.all([
              queryClient.invalidateQueries({
                queryKey: ['dispatcher', 'missions'],
              }),
              queryClient.invalidateQueries({
                queryKey: ['dispatcher', 'mission', next.id],
              }),
            ]),
          )
          .catch(() => {})
        return next
      })
    },
  })

  useEffect(() => {
    const missionId = mission?.missionId
    if (!missionId) return undefined
    let cancelled = false
    const poll = async () => {
      try {
        const res = await fetch(
          `/api/conductor-spawn?missionId=${encodeURIComponent(missionId)}&lines=60`,
          { cache: 'no-store' },
        )
        if (!res.ok) return
        const data = (await res.json()) as ConductorResponse
        if (cancelled || !data.ok) return
        setMission((current) => {
          if (!current || current.missionId !== missionId) return current
          const updatedAt = new Date().toISOString()
          const conductorAgents = buildMissionAgents(data)
          const retainedAdapterAgents = current.agents.filter(
            (agent) =>
              agent.source === 'codex' ||
              agent.source === 'terminal' ||
              agent.source === 'browser' ||
              agent.source === 'finder' ||
              agent.source === 'memory' ||
              agent.source === 'trae-cn',
          )
          const next: MissionState = {
            ...current,
            status:
              data.mission?.status === 'blocked'
                ? 'blocked'
                : data.mission?.status === 'completed'
                  ? 'done'
                  : 'running',
            agents: [...conductorAgents, ...retainedAdapterAgents],
            events: buildMissionEvents(current.objective, data),
            runs: [
              ...conductorAgents.map((agent) => ({
                id: `${current.id}-${agent.id}`,
                adapterId: agent.source || agent.id,
                label: agent.name,
                status: agentStatusToRunStatus(agent.status),
                task: agent.task,
                rationale: agent.evidence,
                evidence: agent.evidence,
                updatedAt,
              })),
              ...(current.runs ?? []).filter(
                (run) =>
                  run.adapterId === 'codex' ||
                  run.adapterId === 'terminal' ||
                  run.adapterId === 'browser' ||
                  run.adapterId === 'finder' ||
                  run.adapterId === 'memory' ||
                  run.adapterId === 'trae-cn',
              ),
            ],
            result: data.mission?.lines?.slice(-8).join('\n') || current.result,
            updatedAt,
          }
          void persistMissionState(next)
            .then(() =>
              Promise.all([
                queryClient.invalidateQueries({
                  queryKey: ['dispatcher', 'missions'],
                }),
                queryClient.invalidateQueries({
                  queryKey: ['dispatcher', 'mission', next.id],
                }),
              ]),
            )
            .catch(() => {})
          return next
        })
      } catch {
        // transient poll errors are fine
      }
    }
    void poll()
    const timer = window.setInterval(() => void poll(), 3500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [mission?.missionId])

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--theme-bg)] text-[var(--theme-text)]">
      <DispatcherHeader />

      <div className="grid min-h-0 flex-1 gap-0 md:grid-cols-[320px_minmax(0,1fr)_340px]">
        <ProjectRail
          filteredProjects={filteredProjects}
          hiddenCount={projectsQuery.data?.hiddenCount ?? 0}
          selectedProjectId={selectedProjectId}
          projectFilter={projectFilter}
          showHiddenProjects={showHiddenProjects}
          customPath={customPath}
          customName={customName}
          projectPreferencePending={projectPreferenceMutation.isPending}
          createProjectPending={createProjectMutation.isPending}
          onSelectProject={setSelectedProjectId}
          onProjectFilterChange={setProjectFilter}
          onToggleHiddenProjects={() => setShowHiddenProjects((value) => !value)}
          onTogglePinned={(project) =>
            projectPreferenceMutation.mutate({
              projectId: project.id,
              pinned: !project.pinned,
            })
          }
          onToggleHidden={(project) =>
            projectPreferenceMutation.mutate({
              projectId: project.id,
              hidden: !project.hidden,
            })
          }
          onCustomPathChange={setCustomPath}
          onCustomNameChange={setCustomName}
          onCreateProject={() => void createProjectMutation.mutateAsync()}
        />

        <main className="min-h-0 border-r border-[var(--theme-border)] bg-[var(--theme-bg)]">
          <div className="flex h-full min-h-0 flex-col">
            <div className="border-b border-[var(--theme-border)] px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
                    Mission Intake
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-[var(--theme-text)]">
                    只在这里输入任务，Hermes 负责分派
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--theme-muted-2)]">
                    <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-card)] px-2 py-0.5">
                      {missionProjectLabel}
                    </span>
                    <span className="truncate">{missionProjectPathLabel}</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-xs text-[var(--theme-muted-2)]">
                  <span className="font-medium text-[var(--theme-text)]">当前策略：</span>
                  可见轨迹 · 风险门禁 · 证据收口
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
              <MissionInput
                objective={objective}
                missionProjectLabel={missionProjectLabel}
                activeAgentCount={activeAgentCount}
                approvalRequestCount={approvalRequests.length}
                interventionNeeded={interventionNeeded}
                evidenceCount={evidenceCount}
                hasMission={Boolean(mission)}
                dispatchPending={dispatchMutation.isPending}
                hasSelectedProject={Boolean(selectedProject)}
                onObjectiveChange={setObjective}
                onDispatch={() => void dispatchMutation.mutateAsync()}
                onClear={() => {
                  setObjective('')
                  setMission(null)
                }}
              />

              <MissionStats
                activeAgentCount={activeAgentCount}
                blockedAgentCount={blockedAgentCount}
                doneAgentCount={doneAgentCount}
                evidenceCount={evidenceCount}
                runCount={runCount}
                interventionNeeded={interventionNeeded}
                approvalRequestCount={approvalRequests.length}
                missionStatus={mission?.status || 'idle'}
              />

              <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                <ExecutionTrace mission={mission} />
                <AgentActivity
                  actionMessage={adapterActionMessage}
                  actionPending={adapterActionMutation.isPending}
                  mission={mission}
                  onAdapterAction={(kind) => adapterActionMutation.mutate(kind)}
                />
              </div>
            </div>
          </div>
        </main>

        <MissionInspector
          missionProjectLabel={missionProjectLabel}
          missionProjectPathLabel={missionProjectPathLabel}
          interventionNeeded={interventionNeeded}
          room={missionRoom}
          roomActionMessage={roomActionMessage}
          roomActionPending={roomActionMutation.isPending}
          approvalRequests={approvalRequests}
          approvalPending={approvalDecisionMutation.isPending}
          approvalMessage={approvalMessage}
          currentProjectMissions={currentProjectMissions}
          selectedMissionId={selectedMissionId}
          adapters={adapters}
          onApprovalDecision={(request, decision) =>
            approvalDecisionMutation.mutate({ request, decision })
          }
          onRoomAction={(payload) => roomActionMutation.mutate(payload)}
          onSelectMission={setSelectedMissionId}
        />
      </div>
    </div>
  )
}
