import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const i18nPath = resolve(root, 'src/lib/i18n.ts')
const source = readFileSync(i18nPath, 'utf8')

function extractObject(name) {
  const match = source.match(
    new RegExp(`const ${name}:?[^=]*= \\{([\\s\\S]*?)\\n\\}`),
  )
  if (!match) throw new Error(`Missing ${name} translations`)
  return [...match[1].matchAll(/'([^']+)':\s*(?:'([^']*)'|\"([^\"]*)\")/g)].map(
    (m) => [m[1], m[2] ?? m[3] ?? ''],
  )
}

const en = new Map(extractObject('EN'))
const zh = new Map(extractObject('ZH'))
const missing = [...en.keys()].filter((key) => !zh.has(key))
const extra = [...zh.keys()].filter((key) => !en.has(key))

const bannedZh = [
  ['nav.dashboard', '仪表板'],
  ['nav.jobs', '作业'],
  ['nav.profiles', '配置文件'],
  ['skills.marketplace', '市场'],
]
const bannedHits = bannedZh.filter(([key, value]) => zh.get(key) === value)

if (missing.length || extra.length || bannedHits.length) {
  console.error(JSON.stringify({ missing, extra, bannedHits }, null, 2))
  process.exit(1)
}

console.log(
  JSON.stringify({ status: 'ok', enKeys: en.size, zhKeys: zh.size }, null, 2),
)
