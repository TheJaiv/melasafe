import { useEffect, useRef } from 'react'
import { densityBand } from '../scenario'
import { CRUSHED, ENTRIES, GATE, newScene, PACKED, step, TARGET, type Scene } from './walkers'

function draw(ctx: CanvasRenderingContext2D, s: Scene) {
  const { w, h, k } = s
  const gx = GATE.x * w
  const gy = GATE.y * h
  ctx.clearRect(0, 0, w, h)

  ctx.strokeStyle = '#ecece6'
  ctx.lineWidth = 34 * k
  for (const e of ENTRIES) {
    ctx.beginPath()
    ctx.moveTo(e.x * w, e.y * h)
    ctx.lineTo(gx, gy)
    ctx.lineTo(TARGET.x * w, TARGET.y * h)
    ctx.stroke()
  }

  ctx.strokeStyle = '#b9b9b1'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(gx, h * 0.14)
  ctx.lineTo(gx, gy - 16 * k)
  ctx.moveTo(gx, gy + 16 * k)
  ctx.lineTo(gx, h * 0.86)
  ctx.stroke()

  const size = 84 * k
  ctx.strokeStyle = '#1a1a1a'
  ctx.lineWidth = 2
  ctx.strokeRect(TARGET.x * w - size / 2, TARGET.y * h - size * 0.65, size, size * 1.3)
  ctx.fillStyle = '#444'
  ctx.font = '13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Darshan', TARGET.x * w, TARGET.y * h - size * 0.65 - 8)
  ctx.fillText('Gate', gx, h * 0.14 - 8)

  const amber = densityBand(3).color
  const red = densityBand(5).color
  for (const p of s.walkers) {
    ctx.fillStyle = p.near >= CRUSHED ? red : p.near >= PACKED ? amber : '#77776f'
    ctx.beginPath()
    ctx.arc(p.x, p.y, 3.8 * k, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** The animation behind the headline. It rests while off screen, and is one still frame for people who ask for less motion. */
export function CrowdScene() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let scene: Scene | null = null
    let visible = true
    let last = 0
    let frame = 0

    const fit = () => {
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height || (scene && scene.w === width && scene.h === height)) return
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene = newScene(width, height)
      for (let i = 0; i < 420; i++) step(scene) // open on a crowd already there
      draw(ctx, scene)
    }
    const loop = (t: number) => {
      // 60 steps a second at most, so it is no faster on a 120 Hz screen.
      if (scene && visible && t - last > 15) {
        last = t
        step(scene)
        draw(ctx, scene)
      }
      frame = requestAnimationFrame(loop)
    }

    const sizes = new ResizeObserver(fit)
    sizes.observe(canvas)
    const seen = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    seen.observe(canvas)
    fit()
    if (!still) frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      seen.disconnect()
    }
  }, [])
  return <canvas ref={ref} className="home-crowd" aria-hidden="true" />
}
