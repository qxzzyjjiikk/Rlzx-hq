import { expect, story } from "../../stories/playwright/story"

story.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

story("shows thinking, search and a human shell label after sending a prompt", async ({ mount, page }) => {
  const root = await mount("app-current-session-surface--rlzx-activity-flow", {
    globals: { theme: "dark", locale: "th" },
  })

  await root.getByRole("button", { name: "ส่ง" }).click()
  await expect(root.getByText("ตรวจสอบโปรเจกต์และรันทดสอบที่เกี่ยวข้อง", { exact: true })).toBeVisible()
  await expect(root.locator(".rlzx-reasoning-trigger")).toBeVisible()
  await expect(root.getByText("กำลังค้นหาในโปรเจกต์", { exact: true }).first()).toBeVisible()

  const shell = root.getByRole("button", { name: /รันคำสั่ง/ })
  await expect(shell).toBeVisible()
  await expect(root.getByText("bun test src/tools/tool-activity.test.ts", { exact: true })).toHaveCount(0)
  await shell.click()
  const details = page.getByRole("dialog")
  await expect(details.getByRole("heading", { name: "สรุป" })).toBeVisible()
  await expect(details.getByText("bun test src/tools/tool-activity.test.ts", { exact: true })).toBeVisible()
  const box = await page.locator(".rlzx-shell-sheet").boundingBox()
  expect(box).toBeTruthy()
  expect(box!.y).toBeGreaterThan(300)
})
