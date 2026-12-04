// Orbit, the AI activity spinner for tool and thinking rows: three dots circle a ring, each trailing a short fading tail.
//
// The browser never runs this file. `script/generate-spinner.ts` bakes it into the APNG frames in `spinner-frames.css`,
// and `Spinner` (variant "orbit") only paints those frames. After changing anything here, run
// `bun run generate:spinner` in packages/ui and commit the regenerated `spinner-frames.css`: `spinner-orbit.test.ts`
// fails until the frames match.

/** Texels per side of a frame. The mask covers the whole spinner, so the dots are drawn as shapes, not on a grid. */
export const orbitTexels = 40

/** Seconds per loop. */
export const orbitLoop = 1.2

/** 50 fps: a 20 ms frame is below the 100 ms floor browsers apply to very short frames. */
export const orbitFps = 50

export const orbitFrameCount = Math.round(orbitLoop * orbitFps)

/** Loop phase of the frozen pose shown for reduced motion. */
export const orbitStillPhase = 0.1

export const orbitDots = 3

/** Ring radius and head radius, in a 16-unit viewBox. */
export const orbitRadius = 5.2

export const orbitHead = 1.7

/** The tail: samples behind the head, their spacing in turns, and their size and opacity relative to the head. */
export const orbitTail = [
  { behind: 0, size: 1, level: 1 },
  { behind: 0.035, size: 0.82, level: 0.55 },
  { behind: 0.07, size: 0.66, level: 0.3 },
  { behind: 0.105, size: 0.5, level: 0.14 },
] as const

const supersample = 4

/** Where a head is at loop phase 0–1 (0 is 12 o'clock, clockwise), as a point in the 16-unit viewBox. */
export function orbitPoint(turns: number) {
  const angle = turns * 2 * Math.PI

  return { x: 8 + orbitRadius * Math.sin(angle), y: 8 - orbitRadius * Math.cos(angle) }
}

/** The opacity (0–1) the mask has at texel (column, row) at loop phase 0–1. */
export function orbitCoverage(column: number, row: number, phase: number) {
  const scale = 16 / orbitTexels
  const samples = Array.from({ length: supersample * supersample }, (_, index) => ({
    x: (column + ((index % supersample) + 0.5) / supersample) * scale,
    y: (row + (Math.floor(index / supersample) + 0.5) / supersample) * scale,
  }))

  const heads = Array.from({ length: orbitDots }, (_, dot) => dot / orbitDots)

  const total = samples.reduce((sum, sample) => {
    const level = heads.reduce((top, head) => {
      return orbitTail.reduce((best, tail) => {
        const point = orbitPoint(phase + head - tail.behind)
        const radius = orbitHead * tail.size

        return Math.hypot(sample.x - point.x, sample.y - point.y) <= radius ? Math.max(best, tail.level) : best
      }, top)
    }, 0)

    return sum + level
  }, 0)

  return Math.round((total / samples.length) * 1000) / 1000
}
