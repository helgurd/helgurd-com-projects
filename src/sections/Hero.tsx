import { useState } from 'react'

import { Button, ButtonLink } from '../components/Button'
import { HeroHead } from '../components/HeroHead'
import { UploadDialog } from '../components/UploadDialog'
import { BRAND, HERO, IMAGES } from '../content'

/** The project page hero: the title, two pill actions and the 3D robot head. */
export function Hero() {
  const [open, setOpen] = useState(false)
  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(120%_90%_at_70%_30%,#4a110c_0%,#240806_45%,var(--color-bg)_80%)]" />
      <div aria-hidden className="absolute left-[62%] top-[32%] -z-10 size-[min(46vw,620px)] -translate-x-1/2 -translate-y-1/2 animate-glow rounded-full bg-[radial-gradient(circle,rgb(255_70_45/0.4)_0%,rgb(255_70_45/0.13)_40%,transparent_68%)] blur-2xl" />

      <div className="relative grid items-center gap-10 px-5 pb-16 pt-[120px] sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:px-12 lg:pb-20 lg:pt-[150px]">
        <div>
          <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-accent-text">{BRAND.project}</p>
          <h1 id="hero-title" className="mt-3.5 text-[clamp(44px,6vw,76px)] font-normal leading-[0.98] tracking-[-0.06em]">
            <span className="block text-fg">{HERO.titleTop}</span>
            <span className="text-gradient-accent block pb-[0.06em]">{HERO.titleBottom}</span>
          </h1>
          <p className="mt-5 max-w-[44ch] text-[17px] leading-[1.5] tracking-[-0.01em] text-soft">{HERO.lede}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="paper" size="lg" onClick={() => setOpen(true)}>
              {HERO.cta}
            </Button>
            <ButtonLink href="/app" variant="tint" size="lg">
              Open the app
            </ButtonLink>
          </div>
        </div>

        <HeroHead src={IMAGES.robot} alt="A futuristic robot head with glowing red lights, lit by its own cables. Drag to turn it." className="w-full max-w-[min(520px,84vw)]" />
      </div>

      <UploadDialog open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
