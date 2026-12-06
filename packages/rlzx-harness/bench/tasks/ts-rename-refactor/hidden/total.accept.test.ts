import { expect, test } from "bun:test"
import { orderTotal } from "../src/billing"
import { checkout } from "../src/api/checkout"
import { invoiceLine } from "../src/api/invoice"

const lines = [{ price: 10, quantity: 2 }, { price: 5.5, quantity: 1 }]

test("orderTotal keeps the old behaviour without tax", () => {
  expect(orderTotal(lines)).toBe(25.5)
  expect(orderTotal(lines, 0.1)).toBe(22.95)
})

test("orderTotal applies tax after the discount", () => {
  expect(orderTotal(lines, 0.1, 0.07)).toBe(24.56)
  expect(orderTotal(lines, 0, 0.2)).toBe(30.6)
})

test("callers still work", () => {
  expect(checkout(lines, "SAVE10").total).toBe(22.95)
  expect(invoiceLine(lines)).toBe("Total: 25.50")
})
