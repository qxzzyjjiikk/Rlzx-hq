export type Line = { price: number; quantity: number }

/** Subtotal of the lines minus a fractional discount, rounded to cents. */
export function calcTotal(lines: Line[], discount = 0): number {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  return Math.round(subtotal * (1 - discount) * 100) / 100
}
