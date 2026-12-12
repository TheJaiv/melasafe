/** MelaSafe's mark: a gateway arch with three people passing under it, in the accent colour. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 22V11a9 9 0 0 1 18 0v11h-3.5V11a5.5 5.5 0 0 0-11 0v11z" fill="currentColor" />
      <circle cx="9.2" cy="16.4" r="1.5" fill="currentColor" />
      <circle cx="12" cy="13.6" r="1.5" fill="currentColor" />
      <circle cx="14.8" cy="16.4" r="1.5" fill="currentColor" />
    </svg>
  )
}
