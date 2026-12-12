import { reportedVsModel } from './reportedVsModel'

/** "Reported vs model" for a back-test demo (C16), in three lines. Nothing for any other demo. */
export function BacktestBox({ demoId }: { demoId: string }) {
  const box = reportedVsModel(demoId)
  if (!box) return null
  return (
    <div className="editor-box small">
      <h3 className="plan-section">Reported vs model</h3>
      <p>{box.reported}</p>
      <p>{box.model}</p>
      <p className="muted">{box.trust}</p>
    </div>
  )
}
