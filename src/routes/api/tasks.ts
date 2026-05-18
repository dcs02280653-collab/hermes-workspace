import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { requireJsonContentType } from '../../server/rate-limit'
import { createTask, listTasks } from '../../server/tasks-store'

export const Route = createFileRoute('/api/tasks')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const tasks = listTasks({ includeDone: true }).map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.column === 'todo' ? 'backlog' : task.column,
          priority:
            task.priority === 'high'
              ? 'P0'
              : task.priority === 'low'
                ? 'P3'
                : 'P2',
          assignedAgent: task.assignee ?? undefined,
          tags: task.tags,
          dueDate: task.due_date ?? undefined,
          createdAt: task.created_at,
          updatedAt: task.updated_at,
        }))
        return json({ tasks })
      },
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeCheck = requireJsonContentType(request)
        if (contentTypeCheck) return contentTypeCheck
        const body = (await request.json().catch(() => ({}))) as Record<
          string,
          unknown
        >
        if (typeof body.title !== 'string' || !body.title.trim()) {
          return json({ error: 'title is required' }, { status: 400 })
        }
        const rawStatus = typeof body.status === 'string' ? body.status : ''
        const rawPriority = typeof body.priority === 'string' ? body.priority : ''
        const task = createTask({
          id: typeof body.id === 'string' ? body.id : undefined,
          title: body.title,
          description: typeof body.description === 'string' ? body.description : '',
          column:
            rawStatus === 'in_progress' ||
            rawStatus === 'review' ||
            rawStatus === 'done'
              ? rawStatus
              : 'backlog',
          priority:
            rawPriority === 'P0' || rawPriority === 'P1'
              ? 'high'
              : rawPriority === 'P3'
                ? 'low'
                : 'medium',
          assignee:
            typeof body.assignedAgent === 'string' ? body.assignedAgent : null,
          tags: Array.isArray(body.tags)
            ? body.tags.filter((tag): tag is string => typeof tag === 'string')
            : [],
          due_date: typeof body.dueDate === 'string' ? body.dueDate : null,
          created_by: 'workspace',
        })
        return json({
          task: {
            id: task.id,
            title: task.title,
            description: task.description,
            status: task.column === 'todo' ? 'backlog' : task.column,
            priority:
              task.priority === 'high'
                ? 'P0'
                : task.priority === 'low'
                  ? 'P3'
                  : 'P2',
            assignedAgent: task.assignee ?? undefined,
            tags: task.tags,
            dueDate: task.due_date ?? undefined,
            createdAt: task.created_at,
            updatedAt: task.updated_at,
          },
        }, { status: 201 })
      },
    },
  },
})
