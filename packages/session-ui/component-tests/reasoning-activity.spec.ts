import { expect, story } from "../../stories/playwright/story"

story.describe("phone reasoning activity", () => {
  story.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  story(
    "opens the shared renderer's supplied reasoning in a bottom sheet and dismisses cleanly",
    async ({ mount, page }, info) => {
      const root = await mount("rlzx-reasoning-activity--preview", {
        args: { renderer: "shared", language: "thai" },
        globals: { theme: "dark", locale: "th" },
      })
      expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true)
      const trigger = root.getByRole("button", { name: "คิดเป็นเวลา 6 วินาที", exact: true })
      await expect(trigger).toHaveAttribute("aria-expanded", "false")
      await expect(root.locator('[data-component="markdown"]')).toHaveCount(0)
      await trigger.tap()
      const panel = page.getByRole("dialog")
      await expect(panel.getByRole("heading", { name: "คิดเป็นเวลา 6 วินาที", exact: true })).toBeVisible()
      await expect(panel.getByText("กำลังวางแผนงานพัฒนาระบบ AI เชิงรุก", { exact: true })).toBeVisible()
      await expect(panel.getByText("ปรับสมดุลระหว่างวิสัยทัศน์กับความดูแลรักษาทีม", { exact: true })).toBeVisible()
      await expect(panel.locator('[data-component="markdown"] [data-markdown-block] > p')).toHaveCount(2)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      // The mobile zoom setting (90% by default) widens the layout viewport past the device's 390px.
      const view = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
      const box = await page.locator(".rlzx-reasoning-sheet").boundingBox()
      expect(box).toBeTruthy()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(view.width)
      expect(box!.y).toBeGreaterThan(80)
      expect(box!.y + box!.height).toBeLessThanOrEqual(view.height)
      await page.screenshot({ path: info.outputPath("mobile-reasoning.png"), fullPage: true })
      await page.setViewportSize({ width: 1280, height: 900 })
      const wide = await page.locator(".rlzx-reasoning-sheet").boundingBox()
      expect(wide).toBeTruthy()
      expect(wide!.x).toBeGreaterThan(100)
      expect(wide!.y).toBeGreaterThan(80)
      expect(wide!.x + wide!.width).toBeLessThan(1280)
      await page.screenshot({ path: info.outputPath("desktop-reasoning.png"), fullPage: true })
      await page.setViewportSize({ width: 390, height: 844 })
      await panel.getByRole("button", { name: "ปิด", exact: true }).tap()
      await expect(panel).toHaveCount(0)
      await trigger.tap()
      await expect(panel).toBeVisible()
      await panel.getByRole("button", { name: "ปิด", exact: true }).tap()
      await expect(panel).toHaveCount(0)
    },
  )
})

story("updates elapsed time from the supplied start time and freezes at completion", async ({ mount, page }) => {
  const time = new Date("2025-01-01T00:00:00Z")
  await page.clock.install({ time })
  await page.clock.pauseAt(time)
  const root = await mount("rlzx-reasoning-activity--preview", { args: { streaming: true } })
  const trigger = root.locator(".rlzx-reasoning-trigger")
  await expect(trigger).toHaveAccessibleName("Thinking for 0s")
  await trigger.click()
  const panel = page.getByRole("dialog")
  await expect(panel.getByRole("heading", { name: "Thinking for 0s", exact: true })).toBeVisible()
  await page.clock.runFor(3_000)
  await expect(panel.getByRole("heading", { name: "Thinking for 3s", exact: true })).toBeVisible()
  await page.keyboard.press("Escape")
  await page.clock.runFor(150)
  await expect(panel).toHaveCount(0)
  await root.getByRole("button", { name: "Complete", exact: true }).click()
  await expect(trigger).toHaveAccessibleName("Thought for 3s")
  await page.clock.runFor(5_000)
  await expect(trigger).toHaveAccessibleName("Thought for 3s")
  await expect(root.locator('[data-component="tool-activity-icon"]')).toHaveAttribute("data-active", "false")
})

story("keeps full reasoning inline and does not open a modal automatically", async ({ mount, page }) => {
  const root = await mount("rlzx-reasoning-activity--preview", { args: { inline: true } })
  await expect(root.getByText("Inspecting the project structure before editing.", { exact: true })).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

story("does not invent a duration or reasoning text when the provider supplies neither", async ({ mount, page }) => {
  const root = await mount("rlzx-reasoning-activity--preview", { args: { empty: true, timestamps: false } })
  await root.getByRole("button", { name: "Thought", exact: true }).click()
  const panel = page.getByRole("dialog")
  await expect(panel.getByRole("heading", { name: "Thought", exact: true })).toBeVisible()
  await expect(panel.getByText("This model did not provide reasoning details.", { exact: true })).toBeVisible()
  await expect(panel.locator('[data-component="markdown"]')).toHaveCount(0)
})

story("closes the sheet when its source row is removed", async ({ mount, page }) => {
  const root = await mount("rlzx-reasoning-activity--preview")
  await root.getByRole("button", { name: "Thought for 6s", exact: true }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  // A host can remove the row while a dialog is open (navigation/virtualization).
  // Invoke the fixture's data control, rather than trying to click through a modal.
  await root
    .getByRole("button", { name: "Remove row", exact: true, includeHidden: true })
    .evaluate((button: HTMLButtonElement) => button.click())
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(root.locator(".rlzx-reasoning-trigger")).toHaveCount(0)
  await root.getByRole("button", { name: "Add update", exact: true }).click()
})
