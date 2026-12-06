import { orderTotal } from "../billing/total"
import type { Line } from "../billing"

export function invoiceLine(lines: Line[]) {
  return `Total: ${orderTotal(lines).toFixed(2)}`
}
