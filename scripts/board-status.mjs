// Writes public/status.json for the /status page (task C01).
// Reads board/todo, board/doing, board/done, board/LANES.md, board/DECISIONS.md
// and the last 30 commits. Runs before every build (package.json "prebuild").
// Run by hand for `npm run dev`: node scripts/board-status.mjs

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const COLUMNS = ['todo', 'doing', 'done']
const MAX_COMMITS = 30
const MAX_DECISIONS = 12

function field(text, name) {
  const m = text.match(new RegExp(`^- ${name}:[ \\t]*(.*)$`, 'm'))
  return m ? m[1].trim() : ''
}

function section(text, heading) {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase())
  if (start < 0) return []
  const out = []
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,2} /.test(line)) break
    out.push(line)
  }
  return out
}

function bullets(lines) {
  return lines.filter((l) => /^\s*- /.test(l)).map((l) => l.replace(/^\s*- /, '').trim())
}

export function parseTask(fileName, text) {
  const id = fileName.split('-')[0]
  const heading = (text.match(/^# (.*)$/m) || ['', id])[1].trim()
  const title = heading.startsWith(id) ? heading.slice(id.length).trim() : heading
  const deps = field(text, 'Depends on')
  return {
    id,
    lane: id.charAt(0),
    title,
    owner: field(text, 'Owner'),
    started: field(text, 'Started'),
    dependsOn: !deps || /^none$/i.test(deps) ? [] : deps.split(/[,\s]+/).filter(Boolean),
    result: section(text, 'Result').join('\n').trim(),
  }
}

export function parseLanes(text) {
  return text
    .split('\n')
    .filter((l) => l.trim().startsWith('|'))
    .map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
    .filter((cells) => cells[0] && cells[0] !== 'Lane' && !/^-+$/.test(cells[0]))
    .map(([lane, running = '', since = '']) => ({ lane, running, since }))
}

export function parseDecisions(text) {
  return {
    questions: bullets(section(text, 'Questions for humans')),
    decisions: bullets(section(text, 'Decided')).slice(0, MAX_DECISIONS),
  }
}

export function commitLane(subject) {
  const m = subject.match(/^\[([A-Z])\]/)
  return m ? m[1] : 'other'
}

export function markReady(todo, done) {
  const finished = new Set(done.map((t) => t.id))
  return todo.map((t) => ({ ...t, ready: t.dependsOn.every((d) => finished.has(d)) }))
}

function readTasks(root, column) {
  const dir = join(root, 'board', column)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => parseTask(f, readFileSync(join(dir, f), 'utf8')))
}

function readFile(root, ...parts) {
  const path = join(root, ...parts)
  return existsSync(path) ? readFileSync(path, 'utf8') : ''
}

function readCommits(root) {
  try {
    const out = execFileSync(
      'git',
      ['log', `-${MAX_COMMITS}`, '--format=%h%x1f%aI%x1f%an%x1f%s%x1e'],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    )
    const commits = out
      .split('\x1e')
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => {
        const [hash, date, author, subject] = r.split('\x1f')
        return { hash, date, author, subject, lane: commitLane(subject) }
      })
    if (commits.length) return { commits, source: 'git' }
  } catch {
    // git missing or not a repo: fall through
  }
  const sha = process.env.VERCEL_GIT_COMMIT_SHA
  if (sha) {
    const subject = (process.env.VERCEL_GIT_COMMIT_MESSAGE || '').split('\n')[0]
    const commit = {
      hash: sha.slice(0, 7),
      date: '',
      author: process.env.VERCEL_GIT_COMMIT_AUTHOR_NAME || '',
      subject,
      lane: commitLane(subject),
    }
    return { commits: [commit], source: 'vercel' }
  }
  return { commits: [], source: 'none' }
}

export function buildStatus(root) {
  const [todo, doing, done] = COLUMNS.map((c) => readTasks(root, c))
  const { commits, source } = readCommits(root)
  return {
    generatedAt: new Date().toISOString(),
    lanes: parseLanes(readFile(root, 'board', 'LANES.md')),
    tasks: { todo: markReady(todo, done), doing, done },
    ...parseDecisions(readFile(root, 'board', 'DECISIONS.md')),
    commits,
    commitsSource: source,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const status = buildStatus(root)
  mkdirSync(join(root, 'public'), { recursive: true })
  writeFileSync(join(root, 'public', 'status.json'), JSON.stringify(status, null, 2) + '\n')
  const t = status.tasks
  console.log(
    `board-status: ${t.todo.length} todo, ${t.doing.length} doing, ${t.done.length} done, ` +
      `${status.commits.length} commits (${status.commitsSource}) -> public/status.json`,
  )
}
