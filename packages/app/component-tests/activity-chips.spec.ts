import { expect, story } from "../../stories/playwright/story"

story("shows how long each background item has been running, ticking while open", async ({ mount, page }) => {
  // Time moves only when the test advances it, so waiting for fonts cannot add a tick.
  await page.clock.install({ time: new Date("2026-10-19T12:00:00Z") })
  await page.clock.pauseAt(new Date("2026-10-19T12:00:00Z"))
  await mount("session-activity-chips--subagents-and-shells")

  await page.locator('[data-slot="session-activity-chip"]').click()
  const elapsed = page.locator('[data-slot="session-activity-panel"] [data-slot="session-activity-elapsed"]')

  // The story starts its subagents 12 s and 65 s ago, and its shells 62 min and 341 s ago.
  await expect(elapsed).toHaveText(["12s", "1m 05s", "1h 02m", "5m 41s"])
  // A late Inter swap widens the panel; measure after fonts settle.
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const width = await page.locator('[data-slot="session-activity-panel"]').evaluate((node) => node.clientWidth)

  await page.clock.runFor(1_000)
  await expect(elapsed).toHaveText(["13s", "1m 06s", "1h 02m", "5m 42s"])
  expect(await page.locator('[data-slot="session-activity-panel"]').evaluate((node) => node.clientWidth)).toBe(width)
})

story("opens a background shell's output in the menu and returns focus on the way out", async ({ mount, page }) => {
  await mount("session-activity-chips--subagents-and-shells")

  const chip = page.locator('[data-slot="session-activity-chip"]')
  const panel = page.locator('[data-slot="session-activity-panel"]')
  await chip.click()
  const testShell = panel.getByRole("menuitem", { name: /Running command.*Testing the code/ })
  await expect(testShell).not.toContainText("bun test --watch")
  await testShell.click()

  // The story's shells print `$ <id>` and `Ready.`.
  await expect(panel.locator('[data-slot="session-activity-shell-output"]')).toHaveText(/\$ shl_test\s+Ready\./)
  await expect(panel.locator('[data-slot="session-activity-shell-command"]')).toHaveText("Testing the code")
  await expect(panel.locator('[data-slot="session-activity-back"]')).toBeFocused()
  const command = panel.locator('[data-slot="session-activity-shell-command-details"]')
  await expect(command).not.toHaveAttribute("open", "")
  await command.getByText("View command", { exact: true }).click()
  await expect(command).toContainText("bun test --watch src/session")

  await panel.locator('[data-slot="session-activity-back"]').click()
  await expect(panel.getByRole("menuitem", { name: /Running command.*Testing the code/ })).toBeFocused()

  await panel.getByRole("menuitem", { name: /Running command.*Testing the code/ }).click()
  await expect(panel.locator('[data-slot="session-activity-back"]')).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(panel).toBeHidden()
  await expect(chip).toBeFocused()

  // Closing forgets the shell, so the menu opens on the list again.
  await chip.click()
  await expect(panel).toHaveAttribute("data-view", "list")
})

story.describe("on a touch screen", () => {
  story.use({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true })

  story(
    "the background work panel is a bottom sheet with a title, for the list and for one shell",
    async ({ mount, page }) => {
      await mount("session-activity-chips--subagents-and-shells")

      await page.locator('[data-slot="session-activity-chip"]').tap()
      const panel = page.locator('[data-slot="session-activity-panel"]')
      await expect(panel.locator('[data-slot="session-activity-title"]')).toHaveText("Background work")

      const sheet = async () =>
        panel.evaluate((node) => {
          const box = node.getBoundingClientRect()
          return { width: Math.round(box.width), bottom: Math.round(box.bottom), viewport: [innerWidth, innerHeight] }
        })
      const list = await sheet()
      expect(list.width).toBe(list.viewport[0])
      expect(list.bottom).toBe(list.viewport[1])

      await panel.getByRole("menuitem", { name: /Running command.*Testing the code/ }).tap()
      await expect(panel).toHaveAttribute("data-view", "shell")
      const shell = await sheet()
      expect(shell.width).toBe(shell.viewport[0])
      expect(shell.bottom).toBe(shell.viewport[1])
    },
  )
})
