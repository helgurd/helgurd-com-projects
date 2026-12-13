import { useEffect, useRef } from 'react'

import { cx } from '../lib/cx'

/*
  The hero head from the project page, as a React part. The picture is flat, so
  it sits on a 3D stage with copies stacked behind it. A drag turns it like a
  solid object, a double-click puts it back to the front, and vertical page
  scroll still works on touch.
*/

const LAYERS = 24
const DEPTH = 16
const LIMIT_X = 18

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function HeroHead({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const stage = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stageEl = stage.current
    const headEl = head.current
    if (!stageEl || !headEl) return

    const rot = { x: 0, y: 0 }
    let start: { x: number; y: number; rx: number; ry: number } | null = null

    const draw = () => {
      headEl.style.transform = `rotateX(${rot.x.toFixed(2)}deg) rotateY(${rot.y.toFixed(2)}deg)`
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      start = { x: e.clientX, y: e.clientY, rx: rot.x, ry: rot.y }
      headEl.classList.add('dragging')
      stageEl.setPointerCapture?.(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!start) return
      rot.y = start.ry + (e.clientX - start.x) * 0.6
      rot.x = clamp(start.rx - (e.clientY - start.y) * 0.26, -LIMIT_X, LIMIT_X)
      draw()
    }
    const up = (e: PointerEvent) => {
      if (!start) return
      start = null
      headEl.classList.remove('dragging')
      if (stageEl.hasPointerCapture?.(e.pointerId)) stageEl.releasePointerCapture(e.pointerId)
    }
    const reset = () => {
      rot.x = 0
      rot.y = 0
      draw()
    }

    stageEl.addEventListener('pointerdown', down)
    stageEl.addEventListener('pointermove', move)
    stageEl.addEventListener('pointerup', up)
    stageEl.addEventListener('pointercancel', up)
    stageEl.addEventListener('dblclick', reset)
    return () => {
      stageEl.removeEventListener('pointerdown', down)
      stageEl.removeEventListener('pointermove', move)
      stageEl.removeEventListener('pointerup', up)
      stageEl.removeEventListener('pointercancel', up)
      stageEl.removeEventListener('dblclick', reset)
    }
  }, [])

  return (
    <div
      ref={stage}
      role="img"
      aria-label={alt}
      className={cx(
        'relative mx-auto cursor-grab touch-pan-y select-none [perspective:1100px] [filter:drop-shadow(0_26px_40px_rgb(0_0_0/0.45))] active:cursor-grabbing',
        className,
      )}
    >
      <div ref={head} className="relative [transform-style:preserve-3d] [transition:transform_700ms_var(--ease-brand)] [&.dragging]:transition-none">
        {Array.from({ length: LAYERS }, (_, i) => {
          const n = LAYERS - i
          return (
            <span
              key={n}
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[length:100%_100%] bg-no-repeat"
              style={{
                backgroundImage: `url("${src}")`,
                transform: `translateZ(${(-n * (DEPTH / LAYERS)).toFixed(2)}px)`,
                filter: `brightness(${(1 - n * 0.012).toFixed(2)})`,
              }}
            />
          )
        })}
        <img src={src} alt="" width={900} height={858} draggable={false} className="pointer-events-none h-auto w-full" />
      </div>
    </div>
  )
}
