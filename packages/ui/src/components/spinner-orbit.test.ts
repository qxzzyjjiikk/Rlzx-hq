import { expect, test } from "bun:test"
import { spinnerCss } from "../../script/generate-spinner"
import { orbitCoverage, orbitDots, orbitFrameCount, orbitPoint, orbitRadius, orbitTexels } from "./spinner-orbit"

test("the orbit's heads sit evenly on one ring and stay inside the viewBox", () => {
  const heads = Array.from({ length: orbitDots }, (_, dot) => orbitPoint(0.13 + dot / orbitDots))

  heads.forEach((head) => {
    expect(Math.hypot(head.x - 8, head.y - 8)).toBeCloseTo(orbitRadius, 6)
    expect(head.x).toBeGreaterThan(0)
    expect(head.x).toBeLessThan(16)
    expect(head.y).toBeGreaterThan(0)
    expect(head.y).toBeLessThan(16)
  })
  expect(Math.hypot(heads[0]!.x - heads[1]!.x, heads[0]!.y - heads[1]!.y)).toBeCloseTo(
    Math.hypot(heads[1]!.x - heads[2]!.x, heads[1]!.y - heads[2]!.y),
    6,
  )
})

test("the orbit lights the texel under a head fully, leaves the centre empty, and repeats every loop", () => {
  const head = orbitPoint(0)
  const texel = (unit: number) => Math.floor((unit / 16) * orbitTexels)

  expect(orbitCoverage(texel(head.x), texel(head.y), 0)).toBe(1)
  expect(orbitCoverage(orbitTexels / 2, orbitTexels / 2, 0)).toBe(0)
  expect(orbitCoverage(texel(head.x), texel(head.y), 0)).toBe(orbitCoverage(texel(head.x), texel(head.y), 1))
})

test("the orbit's frames move: a later frame differs from the first, and every level is a valid opacity", () => {
  const frame = (index: number) =>
    Array.from({ length: orbitTexels * orbitTexels }, (_, texel) =>
      orbitCoverage(texel % orbitTexels, Math.floor(texel / orbitTexels), index / orbitFrameCount),
    )

  const first = frame(0)

  expect(frame(Math.floor(orbitFrameCount / 4))).not.toEqual(first)
  first.forEach((level) => {
    expect(level).toBeGreaterThanOrEqual(0)
    expect(level).toBeLessThanOrEqual(1)
  })
})

test("the committed stylesheet carries the orbit frames and its reduced-motion pose", async () => {
  const committed = await Bun.file(new URL("./spinner-frames.css", import.meta.url)).text()

  expect(committed).toContain("--spinner-orbit-frames")
  expect(committed).toContain("--spinner-orbit-still")
  expect(committed).toBe(spinnerCss())
})
