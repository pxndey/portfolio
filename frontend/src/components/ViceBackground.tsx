import { useEffect, useRef } from 'react'
import './ViceBackground.css'

// The GTA VI wordmark's two letter contours (V and I), in the source SVG's
// coordinate system. Extracted from the public-domain vector on Wikimedia.
const V_PATH =
  'M-228.435 187.124 l54.2102 112.169 l54.2102-112.169 h-39.7832 l-14.427 31.5106 l-14.4269-31.5106 z'
const I_PATH = 'M-115.882 187.124 v115.026 h39.3576 v-115.026 z'

// The wordmark sits inside two nested SVG transforms in the source file:
//   translate(235.448 -182.724) * matrix(1.53899 0 0 1.53899 126.905 -98.4874)
// Apply them once while sampling, then work in 0..1 space.
const SCALE = 1.53899
const TX = 362.353
const TY = -281.2114
const VB_WIDTH = 251.354
const VB_HEIGHT = 194.956

// Same cycle as the F1 background.
const TRACE_DURATION = 2600
const FADE_DURATION = 900
const TAIL_LENGTH = 0.38
const SEGMENTS = 18

type Point = [number, number]

function samplePath(d: string, count = 260): Point[] {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.style.position = 'absolute'
  svg.style.visibility = 'hidden'
  document.body.appendChild(svg)

  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', d)
  svg.appendChild(path)

  const length = path.getTotalLength()
  const points: Point[] = []
  for (let i = 0; i <= count; i++) {
    const p = path.getPointAtLength((i / count) * length)
    points.push([
      (SCALE * p.x + TX) / VB_WIDTH,
      (SCALE * p.y + TY) / VB_HEIGHT,
    ])
  }

  document.body.removeChild(svg)
  return points
}

/**
 * Light-mode background. This is the F1 background's drawing loop with the VI
 * contour as the track: a bright head, a fading comet tail, trace then fade.
 */
export default function ViceBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const paths = [samplePath(V_PATH), samplePath(I_PATH)]

    let raf = 0
    let width = 0
    let height = 0
    let dpr = 1
    let gradient: CanvasGradient | null = null
    let phase: 'trace' | 'fade' = 'trace'
    let currentPath = 0
    let phaseStart = performance.now()

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = rect.width
      height = rect.height
      dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      gradient = ctx.createLinearGradient(0, 0, width, height)
      gradient.addColorStop(0, '#F47BB5')
      gradient.addColorStop(0.55, '#FF8054')
      gradient.addColorStop(1, '#A855C7')
    }

    const mapPoint = ([nx, ny]: Point): Point => {
      const pad = 0.04
      return [
        (pad + nx * (1 - pad * 2)) * width,
        (pad + ny * (1 - pad * 2)) * height,
      ]
    }

    const drawPath = (points: Point[], progress: number, alphaMul: number) => {
      if (!points.length) return
      const headIdx = Math.min(Math.floor(progress * (points.length - 1)), points.length - 1)
      const tailIdx = Math.max(0, Math.floor((progress - TAIL_LENGTH) * (points.length - 1)))
      const span = headIdx - tailIdx

      for (let s = 0; s < SEGMENTS; s++) {
        const startFrac = s / SEGMENTS
        const endFrac = (s + 1) / SEGMENTS
        const si = Math.min(tailIdx + Math.floor(startFrac * span), points.length - 1)
        const ei = Math.min(tailIdx + Math.floor(endFrac * span), points.length - 1)
        if (ei <= si) continue

        ctx.beginPath()
        const startPoint = points[si]
        if (!startPoint) continue
        const [sx, sy] = mapPoint(startPoint)
        ctx.moveTo(sx, sy)
        for (let j = si + 1; j <= ei; j++) {
          const [x, y] = mapPoint(points[j])
          ctx.lineTo(x, y)
        }
        ctx.strokeStyle = gradient ?? '#F47BB5'
        ctx.globalAlpha = alphaMul * (0.12 + endFrac * 0.32)
        ctx.lineWidth = 0.9 + endFrac * 0.6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.stroke()
      }

      const headPoint = points[headIdx]
      if (!headPoint) return
      const [hx, hy] = mapPoint(headPoint)
      ctx.beginPath()
      ctx.arc(hx, hy, 2.4, 0, Math.PI * 2)
      ctx.fillStyle = '#F47BB5'
      ctx.globalAlpha = alphaMul * 0.6
      ctx.fill()
    }

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height)
      for (const points of paths) {
        if (!points.length) continue
        ctx.beginPath()
        const [sx, sy] = mapPoint(points[0])
        ctx.moveTo(sx, sy)
        for (let i = 1; i < points.length; i++) {
          const [x, y] = mapPoint(points[i])
          ctx.lineTo(x, y)
        }
        ctx.strokeStyle = gradient ?? '#F47BB5'
        ctx.globalAlpha = 0.22
        ctx.lineWidth = 0.8
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    const draw = (now: number) => {
      if (document.hidden) {
        raf = 0
        return
      }

      ctx.clearRect(0, 0, width, height)

      const elapsed = now - phaseStart
      let progress: number
      let alphaMul = 1

      if (phase === 'trace') {
        progress = Math.min(elapsed / TRACE_DURATION, 1)
        if (progress >= 1) {
          phase = 'fade'
          phaseStart = now
        }
      } else {
        progress = 1
        alphaMul = Math.max(1 - elapsed / FADE_DURATION, 0)
        if (alphaMul <= 0) {
          currentPath = (currentPath + 1) % paths.length
          phase = 'trace'
          phaseStart = now
          progress = 0
        }
      }

      drawPath(paths[currentPath], progress, alphaMul)
      ctx.globalAlpha = 1

      raf = requestAnimationFrame(draw)
    }

    resize()

    if (prefersReducedMotion) {
      drawStatic()
    } else {
      raf = requestAnimationFrame(draw)
    }

    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} className="vice-background" aria-hidden="true" />
}
