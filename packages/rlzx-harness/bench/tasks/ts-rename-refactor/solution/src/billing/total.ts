export type Line = { price: number; quantity: number }

/** Subtotal of the lines minus a fractional discount, plus tax on the result, rounded to cents. */
export function orderTotal(lines: Line[], discount = 0, taxRate = 0): number {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  return Math.round(subtotal * (1 - discount) * (1 + taxRate) * 100) / 100
}
