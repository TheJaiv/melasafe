// C16: a tab opened before a deploy asks for worker files that the deploy replaced. The worker then fails to load and
// the Worker fires `error`. Every worker catches its own errors and posts them back, so an `error` event on the Worker
// itself means its file did not load: say so and ask for a reload, never leave a check waiting for ever.

/** What every worker wrapper rejects with when the worker's file did not load. */
export const UPDATED_MESSAGE = 'MelaSafe was updated. Reload the page.'

/** True when `message` is the one above, so the screen can offer a Reload button. */
export const isUpdatedMessage = (message: string | null | undefined): boolean => message === UPDATED_MESSAGE
