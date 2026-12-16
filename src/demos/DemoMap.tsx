import './demos.css'

// The saved crowd picture of a demo (B32), drawn by scripts/demo-pictures.ts from the run the demo does.

export function DemoMap({ id, title }: { id: string; title: string }) {
  return <img className="demo-map" src={`/demo-maps/${id}.svg`} alt={`Map of where the crowd packs: ${title}`} width={400} height={400} loading="lazy" />
}

export function DemoMapKey() {
  return (
    <p className="demo-map-key">
      <span className="demo-key demo-key-danger" /> Crush density, 5 people per m² or more; darker lasts longer. <span className="demo-key demo-key-busy" /> Crowded, 3 to 5 per m².{' '}
      <span className="demo-key demo-key-walked" /> Where people walked.
    </p>
  )
}
