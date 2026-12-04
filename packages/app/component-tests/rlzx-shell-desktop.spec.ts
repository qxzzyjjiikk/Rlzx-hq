import { expect, story } from "../../stories/playwright/story"

story("keeps shell details inline on desktop", async ({ mount, page }) => {
  const root = await mount("app-current-session-surface--rlzx-activity-flow", {
    globals: { theme: "dark", locale: "th" },
  })

  await root.locator("[contenteditable]").press("Enter")
  const shell = root.getByRole("button", { name: /รันคำสั่ง/ })
  await expect(shell).toBeVisible()
  await shell.click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(root.getByText("bun test src/tools/tool-activity.test.ts", { exact: true })).toBeVisible()
})
