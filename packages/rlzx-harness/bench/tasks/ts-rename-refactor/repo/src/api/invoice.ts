import { calcTotal } from "../billing/total"
import type { Line } from "../billing"

export function invoiceLine(lines: Line[]) {
  return `Total: ${calcTotal(lines).toFixed(2)}`
}
