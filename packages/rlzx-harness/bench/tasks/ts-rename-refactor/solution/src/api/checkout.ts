import { orderTotal, type Line } from "../billing"

export function checkout(lines: Line[], coupon?: string) {
  const discount = coupon === "SAVE10" ? 0.1 : 0
  return { total: orderTotal(lines, discount), currency: "USD" }
}
