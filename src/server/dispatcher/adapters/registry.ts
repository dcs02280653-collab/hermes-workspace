import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { listProfileCronJobs } from '../../hermes-cron-profiles'

import type {
  DispatcherAdapterHealth,
  DispatcherAdapterManifest,
  DispatcherAdapterProjection,
  DispatcherAdapterRegistryEntry,
} from './types'

function nowIso(): string {
  return new Date().toISOString()
}

function health(
  status: DispatcherAdapterHealth['status'],
  message: string,
  evidence?: string,
): DispatcherAdapterHealth {
  return { status, checkedAt: nowIso(), message, evidence }
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

function manifest(
  input: Omit<DispatcherAdapterManifest, 'enabled'> & { enabled?: boolean },
): DispatcherAdapterManifest {
  return {
    enabled: true,
    ...input,
  }
}

const registry: Array<DispatcherAdapterRegistryEntry> = [
  {
    manifest: manifest({
      id: 'swarm',
      label: 'Hermes Swarm',
      kind: 'swarm',
      description:
        '复用现有 Conductor/Swarm worker runtime，适合多 Agent 拆分与轮询。',
      capabilities: [
        {
          id: 'spawn-mission',
          label: '创建/轮询 Swarm Mission',
          description:
            '通过现有 conductor-spawn bridge 生成 mission 并读取 assignments/checkpoints。',
          outputKinds: ['decision', 'log', 'test'],
          canRunInBackground: true,
          requiresProjectPath: true,
        },
      ],
      riskPolicy: {
        defaultRisk: 'medium',
        requiresApprovalFor: ['external-send', 'permission-change'],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () => {
      const ok = await pathExists(path.join(process.cwd(), 'swarm.yaml'))
      return ok
        ? health(
            'available',
            'swarm.yaml 可读，Swarm bridge 可作为默认调度后端。',
            'swarm.yaml',
          )
        : health(
            'unavailable',
            '未找到 swarm.yaml，Swarm adapter 不应被选为必需目标。',
          )
    },
  },
  {
    manifest: manifest({
      id: 'codex',
      label: 'Codex',
      kind: 'agent',
      description:
        '生成 Codex handoff/goal 草案；不修改 Codex LinkAI 代理配置。',
      capabilities: [
        {
          id: 'goal-draft',
          label: '生成 Codex Goal Draft',
          description:
            '把任务转为可审计 Codex goal/handoff，执行前保留用户授权边界。',
          outputKinds: ['decision', 'file', 'log'],
          canRunInBackground: true,
          requiresProjectPath: true,
        },
      ],
      riskPolicy: {
        defaultRisk: 'high',
        requiresApprovalFor: [
          'git-push',
          'publish',
          'credential-access',
          'permission-change',
        ],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () => {
      const configPath = path.join(os.homedir(), '.codex', 'config.toml')
      const exists = await pathExists(configPath)
      return exists
        ? health(
            'available',
            '检测到 Codex 配置；Dispatcher 仅生成/派发任务，不改代理配置。',
            '~/.codex/config.toml',
          )
        : health(
            'degraded',
            '未检测到 Codex 配置；仍可生成 handoff 草案，但不能假定本机 Codex 可执行。',
          )
    },
  },
  {
    manifest: manifest({
      id: 'terminal',
      label: 'Terminal',
      kind: 'terminal',
      description: '运行白名单验证命令并回收 exit code/stdout 摘要。',
      capabilities: [
        {
          id: 'verification-command',
          label: '白名单验证命令',
          description:
            '执行 lint/test/doctor 等低风险命令；写入/删除/发布类命令进入 approval。',
          outputKinds: ['command', 'test', 'log'],
          canRunInBackground: false,
          requiresProjectPath: true,
        },
      ],
      riskPolicy: {
        defaultRisk: 'medium',
        requiresApprovalFor: [
          'file-delete',
          'git-push',
          'publish',
          'permission-change',
        ],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () =>
      health(
        'available',
        'Node server 可访问本地 shell；执行仍需风险策略约束。',
      ),
  },
  {
    manifest: manifest({
      id: 'browser',
      label: 'Browser / Chrome',
      kind: 'browser',
      description: '授权登录态复用、页面验证、截图、console/network 摘要。',
      capabilities: [
        {
          id: 'browser-check',
          label: '页面验证与截图',
          description: '打开/验证 URL，读取非敏感 runtime evidence。',
          outputKinds: ['browser', 'screenshot', 'http', 'log'],
          canRunInBackground: false,
          requiresProjectPath: false,
        },
      ],
      riskPolicy: {
        defaultRisk: 'high',
        requiresApprovalFor: [
          'browser-submit',
          'payment',
          'credential-access',
          'permission-change',
        ],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () =>
      health('degraded', 'M4 仅登记能力；实际浏览器控制在 M6 接入授权边界。'),
  },
  {
    manifest: manifest({
      id: 'finder',
      label: 'Finder / Files',
      kind: 'filesystem',
      description: '定位项目目录和文件；移动/删除必须确认。',
      capabilities: [
        {
          id: 'reveal-path',
          label: '定位文件/目录',
          description:
            '打开 Finder 或返回路径 evidence；破坏性文件动作走 approval。',
          outputKinds: ['file', 'decision'],
          canRunInBackground: false,
          requiresProjectPath: true,
        },
      ],
      riskPolicy: {
        defaultRisk: 'medium',
        requiresApprovalFor: ['file-delete', 'credential-access'],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () =>
      health(
        process.platform === 'darwin' ? 'available' : 'degraded',
        'Finder 能力依赖 macOS；非 macOS 仅保留文件路径 evidence。',
      ),
  },
  {
    manifest: manifest({
      id: 'memory',
      label: 'Memory',
      kind: 'memory',
      description:
        '检索 Engram/Research KB 摘要；durable lesson 仍由 Engram 协议保存。',
      capabilities: [
        {
          id: 'memory-search',
          label: '检索历史决策/经验',
          description: '读取项目相关摘要，避免重复排查和重复设计。',
          outputKinds: ['memory', 'decision'],
          canRunInBackground: true,
          requiresProjectPath: false,
        },
      ],
      riskPolicy: {
        defaultRisk: 'medium',
        requiresApprovalFor: ['credential-access'],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () =>
      health(
        'degraded',
        'M4 只登记 Memory adapter；实际 Engram/Research KB 调用由 M6 接入。',
      ),
  },
  {
    manifest: manifest({
      id: 'trae-cn',
      label: 'Trae CN',
      kind: 'external',
      description: '通过 Codex Hub handoff packet 与外部慢代理协作。',
      capabilities: [
        {
          id: 'handoff-packet',
          label: '生成 Handoff Packet',
          description: '把问题、证据和验收标准打包给外部研判/实现代理。',
          outputKinds: ['decision', 'file', 'log'],
          canRunInBackground: true,
          requiresProjectPath: true,
        },
      ],
      riskPolicy: {
        defaultRisk: 'medium',
        requiresApprovalFor: ['external-send', 'credential-access'],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () =>
      health(
        'degraded',
        'M4 只登记 Trae CN handoff 能力；结果回收在 M6 接入。',
      ),
  },

  {
    manifest: manifest({
      id: 'automation',
      label: 'Automation / Cron',
      kind: 'automation',
      description:
        '把 Slate 风格的每天/工作日/每周/自定义调度体验沉到高级自动化能力，第一入口只显示计划摘要。',
      capabilities: [
        {
          id: 'schedule-mission',
          label: '创建计划任务',
          description:
            '用预设或自定义 cron 创建 Hermes 计划任务；提交前必须由用户确认。',
          outputKinds: ['schedule', 'decision', 'log'],
          canRunInBackground: true,
          requiresProjectPath: false,
        },
        {
          id: 'run-scheduled-job',
          label: '触发计划任务',
          description: '手动触发已存在计划任务；用于复查或低风险巡检。',
          outputKinds: ['schedule', 'log'],
          canRunInBackground: true,
          requiresProjectPath: false,
        },
      ],
      riskPolicy: {
        defaultRisk: 'medium',
        requiresApprovalFor: [
          'schedule-create',
          'schedule-run',
          'schedule-delete',
          'external-send',
        ],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () => {
      const jobs = listProfileCronJobs()
      const active = jobs.filter((job) => job.enabled && job.state !== 'paused')
      const failed = jobs.filter((job) => job.last_run_success === false)
      if (failed.length > 0) {
        return health(
          'degraded',
          `${jobs.length} 个计划任务，${failed.length} 个最近失败；请从高级自动化页审阅。`,
          '/jobs',
        )
      }
      if (jobs.length > 0) {
        return health(
          'available',
          `${jobs.length} 个计划任务，${active.length} 个启用；第一入口仅展示摘要。`,
          '/jobs',
        )
      }
      return health(
        'available',
        '暂无计划任务；可从高级自动化页创建。',
        '/jobs',
      )
    },
  },
  {
    manifest: manifest({
      id: 'cloud-code',
      label: 'Cloud Code',
      kind: 'external',
      description: '预留未来云端/第三方 coding agent 接入口。',
      enabled: false,
      capabilities: [
        {
          id: 'future-agent',
          label: 'Future Agent Slot',
          description: '保留 manifest，不参与当前自动规划。',
          outputKinds: ['decision'],
          canRunInBackground: true,
          requiresProjectPath: true,
        },
      ],
      riskPolicy: {
        defaultRisk: 'high',
        requiresApprovalFor: [
          'external-send',
          'credential-access',
          'permission-change',
        ],
        secretRedaction: 'required',
      },
    }),
    healthCheck: async () =>
      health('unavailable', '预留 adapter，尚未配置实际 Cloud Code 后端。'),
  },
]

export function getDispatcherAdapterManifests(): Array<DispatcherAdapterManifest> {
  return registry.map((entry) => entry.manifest)
}

export async function listDispatcherAdapters(): Promise<
  Array<DispatcherAdapterProjection>
> {
  return Promise.all(
    registry.map(async (entry) => ({
      manifest: entry.manifest,
      health: await entry
        .healthCheck()
        .catch((error: unknown) =>
          health(
            'unavailable',
            error instanceof Error
              ? error.message
              : 'adapter health check failed',
          ),
        ),
    })),
  )
}
