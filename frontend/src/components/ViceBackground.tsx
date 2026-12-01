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
const TRACE_DURATION = 4400
const FADE_DURATION = 900
const TAIL_LENGTH = 0.3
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

    const drawRange = (
      points: Point[],
      from: number,
      to: number,
      alpha: number,
      lineWidth: number,
    ) => {
      const start = Math.max(0, from)
      const end = Math.min(points.length - 1, to)
      if (end <= start) return

      ctx.beginPath()
      const startPoint = points[start]
      if (!startPoint) return
      const [sx, sy] = mapPoint(startPoint)
      ctx.moveTo(sx, sy)
      for (let j = start + 1; j <= end; j++) {
        const point = points[j]
        if (!point) break
        const [x, y] = mapPoint(point)
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = gradient ?? '#F47BB5'
      ctx.globalAlpha = alpha
      ctx.lineWidth = lineWidth
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke()
    }

    // One comet runs the whole VI: V first, then I. The gap between the letters
    // is skipped rather than drawn across, so it reads as one continuous stroke.
    const drawTrail = (progress: number, alphaMul: number) => {
      const v = paths[0]
      const i = paths[1]
      if (!v?.length || !i?.length) return

      const vCount = v.length
      const total = vCount + i.length
      const headPos = Math.max(0, Math.min(progress, 1)) * (total - 1)
      const tailPos = Math.max(0, headPos - TAIL_LENGTH * total)
      const headIdx = Math.floor(headPos)
      const tailIdx = Math.floor(tailPos)
      const span = Math.max(1, headIdx - tailIdx)

      for (let s = 0; s < SEGMENTS; s++) {
        const a = tailIdx + Math.floor((s / SEGMENTS) * span)
        const b = tailIdx + Math.floor(((s + 1) / SEGMENTS) * span)
        if (b <= a) continue

        const endFrac = (b - tailIdx) / span
        const alpha = alphaMul * (0.12 + endFrac * 0.32)
        const lineWidth = 0.9 + endFrac * 0.6

        if (a < vCount && b <= vCount) {
          drawRange(v, a, b, alpha, lineWidth)
        } else if (a >= vCount) {
          drawRange(i, a - vCount, b - vCount, alpha, lineWidth)
        } else {
          drawRange(v, a, vCount - 1, alpha, lineWidth)
          drawRange(i, 0, b - vCount, alpha, lineWidth)
        }
      }

      const headPoint = headIdx < vCount ? v[headIdx] : i[headIdx - vCount]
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
          phase = 'trace'
          phaseStart = now
          progress = 0
        }
      }

      drawTrail(progress, alphaMul)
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
