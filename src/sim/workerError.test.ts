import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Layout, Scenario } from '../shared/types'
import { workerPool } from './pool'
import { simulateRangeInWorker } from './rangeInWorker'
import { runInWorker } from './runInWorker'
import { safeLimitInWorker } from './safeLimitInWorker'
import { UPDATED_MESSAGE, isUpdatedMessage } from './workerError'

// C16: a tab older than the last deploy asks for a worker file that is gone. The Worker then fires a plain `error` event
// (no message). Every wrapper must reject with the reload message, so no check waits for ever.
class MissingFileWorker {
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  terminated = false
  postMessage() {
    setTimeout(() => this.onerror?.(new Event('error')), 0)
  }
  terminate() {
    this.terminated = true
  }
}

const layout = {} as Layout
const scenario = {} as Scenario
const real = globalThis.Worker

describe('a worker whose file did not load (C16)', () => {
  beforeEach(() => {
    ;(globalThis as { Worker: unknown }).Worker = MissingFileWorker
  })
  afterEach(() => {
    ;(globalThis as { Worker: unknown }).Worker = real
  })

  it('the run, the safe limit and the range all reject with the reload message', async () => {
    await expect(runInWorker(layout, scenario)).rejects.toThrow(UPDATED_MESSAGE)
    await expect(safeLimitInWorker(layout, scenario)).rejects.toThrow(UPDATED_MESSAGE)
    await expect(simulateRangeInWorker(layout, scenario)).rejects.toThrow(UPDATED_MESSAGE)
  })

  it('a pool job (Fix it, "If more come") rejects with it too', async () => {
    const pool = workerPool<number, number>(() => new MissingFileWorker() as unknown as Worker, (job) => job)
    await expect(pool.run(0, 1, () => {})).rejects.toThrow(UPDATED_MESSAGE)
    pool.cancel()
  })

  it('the screen can tell the reload message from a real error', () => {
    expect(isUpdatedMessage(UPDATED_MESSAGE)).toBe(true)
    expect(isUpdatedMessage('No exit gate.')).toBe(false)
    expect(isUpdatedMessage(null)).toBe(false)
  })
})
