// Types for scripts/board-status.mjs, used by src/status/StatusPage.tsx and its test.

export interface BoardTask {
  /** e.g. "C01" */
  id: string
  /** Lane letter from the id: "A", "B", "C", or "D" for submission tasks. */
  lane: string
  title: string
  owner: string
  started: string
  dependsOn: string[]
  /** One line under "## Result" (done tasks). */
  result: string
  /** todo only: every dependency is in done/. */
  ready?: boolean
}

export interface LaneLine {
  lane: string
  running: string
  since: string
}

export interface BoardCommit {
  hash: string
  date: string
  author: string
  subject: string
  /** "A", "B", "C" from a "[A] ..." subject prefix, otherwise "other". */
  lane: string
}

export interface BoardStatus {
  generatedAt: string
  lanes: LaneLine[]
  tasks: { todo: BoardTask[]; doing: BoardTask[]; done: BoardTask[] }
  questions: string[]
  decisions: string[]
  commits: BoardCommit[]
  /** Where the commits came from: local git, Vercel's env vars, or nothing. */
  commitsSource: 'git' | 'vercel' | 'none'
}

export function parseTask(fileName: string, text: string): BoardTask
export function parseLanes(text: string): LaneLine[]
export function parseDecisions(text: string): { questions: string[]; decisions: string[] }
export function commitLane(subject: string): string
export function markReady(todo: BoardTask[], done: BoardTask[]): BoardTask[]
export function buildStatus(root: string): BoardStatus
