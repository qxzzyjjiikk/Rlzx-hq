import { createLoopDetector } from "../src/loop"

const detector = createLoopDetector()
const samplesMs: number[] = []
const output = "x".repeat(1024)
for (let index = 0; index < 1100; index++) {
  const start = performance.now()
  detector.observe({ session: "benchmark", id: `call-${index}`, tool: "read", input: { path: "source.ts" }, status: "completed", output })
  if (index >= 100) samplesMs.push(performance.now() - start)
}
const ordered = [...samplesMs].sort((a, b) => a - b)
console.log(JSON.stringify({ sample: "1 KiB completed tool result", iterations: samplesMs.length,
  medianMs: ordered[499], p95Ms: ordered[949], totalMs: samplesMs.reduce((sum, value) => sum + value, 0), samplesMs }))
