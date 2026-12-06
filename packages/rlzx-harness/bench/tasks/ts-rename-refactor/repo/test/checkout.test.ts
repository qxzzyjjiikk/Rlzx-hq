import { expect, test } from "bun:test"
import { checkout } from "../src/api/checkout"
import { invoiceLine } from "../src/api/invoice"

const lines = [{ price: 10, quantity: 2 }, { price: 5.5, quantity: 1 }]

test("checkout applies the coupon", () => {
  expect(checkout(lines, "SAVE10").total).toBe(22.95)
})

test("invoice shows the total", () => {
  expect(invoiceLine(lines)).toBe("Total: 25.50")
})
