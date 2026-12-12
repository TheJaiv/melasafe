import { isUpdatedMessage } from '../sim/workerError'

/** A check that stopped. A tab older than the last deploy cannot load the workers: then it says "MelaSafe was updated.
 * Reload the page." with a Reload button, instead of waiting for ever (C16). */
export function Stopped({ what, message }: { what: string; message: string }) {
  if (!isUpdatedMessage(message))
    return (
      <p>
        {what} stopped: {message}
      </p>
    )
  return (
    <p role="alert">
      {message}{' '}
      <button type="button" className="btn" onClick={() => window.location.reload()}>
        Reload
      </button>
    </p>
  )
}
