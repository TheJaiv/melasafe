import { useEffect, useState } from 'react'
import type { BoardCommit, BoardStatus, BoardTask } from '../../scripts/board-status.mjs'
import './status.css'
import { LookSwitch } from '../app/LookSwitch'

// /status: build progress for the team (task C01). Reads public/status.json,
// which scripts/board-status.mjs writes before every build.

const LANE_NAMES: Record<string, string> = {
  A: 'A - Simulation',
  B: 'B - App',
  C: 'C - AI, Adaption, status',
  D: 'Submission',
  other: 'Other',
}
const LANE_ORDER = ['A', 'B', 'C', 'D']

function when(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function TaskLine({ t, extra }: { t: BoardTask; extra?: string }) {
  return (
    <li>
      <span className="status-id">{t.id}</span> {t.title}
      {extra ? <span className="status-muted"> - {extra}</span> : null}
    </li>
  )
}

function CommitList({ commits }: { commits: BoardCommit[] }) {
  return (
    <ul className="status-list">
      {commits.map((c) => (
        <li key={c.hash}>
          <code>{c.hash}</code> {c.subject}
          <span className="status-muted">
            {' '}
            - {c.author}
            {c.date ? `, ${when(c.date)}` : ''}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function StatusPage() {
  const [status, setStatus] = useState<BoardStatus | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/status.json', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<BoardStatus>
      })
      .then(setStatus)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  if (error) {
    return (
      <main className="status">
        <h1>Build status</h1>
        <p>
          No status.json yet ({error}). It is written by every build. Locally, run{' '}
          <code>node scripts/board-status.mjs</code> and reload.
        </p>
      </main>
    )
  }
  if (!status) {
    return (
      <main className="status">
        <h1>Build status</h1>
        <p className="status-muted">Loading...</p>
      </main>
    )
  }

  const { todo, doing, done } = status.tasks
  const all = [...todo, ...doing, ...done]
  const lanes = [...new Set([...LANE_ORDER, ...all.map((t) => t.lane)])].filter((l) => all.some((t) => t.lane === l))
  const count = (list: BoardTask[], lane: string) => list.filter((t) => t.lane === lane).length
  const total = todo.length + doing.length + done.length
  const commitGroups = [...LANE_ORDER, 'other']
    .map((lane) => ({ lane, commits: status.commits.filter((c) => c.lane === lane) }))
    .filter((g) => g.commits.length > 0)

  return (
    <main className="status">
      <p>
        <a href="/">Back to MelaSafe</a>
      </p>
      <h1>Build status</h1>
      <p className="status-muted">
        Board as of the last deploy, {when(status.generatedAt)} IST. {done.length} of {total} tasks done.
      </p>
      <LookSwitch />

      <h2>Lanes</h2>
      <table className="status-table">
        <thead>
          <tr>
            <th>Lane</th>
            <th>Running now</th>
            <th>Since (IST)</th>
          </tr>
        </thead>
        <tbody>
          {status.lanes.map((l) => (
            <tr key={l.lane}>
              <td>{l.lane}</td>
              <td>{l.running || 'free'}</td>
              <td>{l.since}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Tasks</h2>
      <table className="status-table">
        <thead>
          <tr>
            <th>Lane</th>
            <th>To do</th>
            <th>Ready</th>
            <th>Doing</th>
            <th>Done</th>
          </tr>
        </thead>
        <tbody>
          {lanes.map((lane) => (
            <tr key={lane}>
              <td>{LANE_NAMES[lane] ?? lane}</td>
              <td>{count(todo, lane)}</td>
              <td>{todo.filter((t) => t.lane === lane && t.ready).length}</td>
              <td>{count(doing, lane)}</td>
              <td>{count(done, lane)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Doing now</h2>
      {doing.length ? (
        <ul className="status-list">
          {doing.map((t) => (
            <TaskLine
              key={t.id}
              t={t}
              extra={[t.owner || 'no owner', t.started && `since ${t.started}`].filter(Boolean).join(', ')}
            />
          ))}
        </ul>
      ) : (
        <p className="status-muted">Nothing in progress.</p>
      )}

      {status.questions.length > 0 && (
        <>
          <h2>Questions for humans</h2>
          <ul className="status-list">
            {status.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </>
      )}

      <h2>Ready to start</h2>
      {todo.some((t) => t.ready) ? (
        <ul className="status-list">
          {todo
            .filter((t) => t.ready)
            .map((t) => (
              <TaskLine key={t.id} t={t} />
            ))}
        </ul>
      ) : (
        <p className="status-muted">No task is waiting with all its dependencies done.</p>
      )}

      <h2>Done</h2>
      {done.length ? (
        <ul className="status-list">
          {done.map((t) => (
            <TaskLine key={t.id} t={t} extra={t.result.split('\n')[0]} />
          ))}
        </ul>
      ) : (
        <p className="status-muted">Nothing finished yet.</p>
      )}

      <h2>Latest commits</h2>
      {commitGroups.length ? (
        commitGroups.map((g) => (
          <section key={g.lane}>
            <h3>{LANE_NAMES[g.lane] ?? g.lane}</h3>
            <CommitList commits={g.commits} />
          </section>
        ))
      ) : (
        <p className="status-muted">Commit history is not available in this build.</p>
      )}

      {status.decisions.length > 0 && (
        <>
          <h2>Decisions</h2>
          <ul className="status-list">
            {status.decisions.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}

export default StatusPage
