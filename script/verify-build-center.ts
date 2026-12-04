// Real-browser verification against an isolated server/database and an actual package build.
// Run after packages/app's production build. No model provider is invoked.
import { chromium, expect } from "../packages/app/node_modules/@playwright/test"
import { Effect } from "../packages/core/node_modules/effect/dist/index.js"
import { ServerProcess } from "../packages/server/src/process"
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const evidence = path.join(root, "docs/ide-evidence/2026-12-02")
const temporary = await mkdtemp(path.join(os.tmpdir(), "rlzx-build-browser-"))
const project = path.join(temporary, "project")
const config = path.join(temporary, "config")
await Promise.all([mkdir(project), mkdir(config), mkdir(evidence, { recursive: true })])
await writeFile(
  path.join(config, "opencode.json"),
  JSON.stringify({
    experimental: { build_center: true },
    permissions: [{ action: "shell", resource: "*", effect: "allow" }],
  }),
)
await writeFile(
  path.join(project, "package.json"),
  JSON.stringify({ packageManager: "bun@1.4.4", scripts: { build: "bun run make.ts" } }),
)
await writeFile(
  path.join(project, "make.ts"),
  "await Bun.write('dist/result.txt', 'BUILT FROM RLZX HQ'); console.log('x'.repeat(70000)); console.log('BUILD COMPLETED')",
)
const password = crypto.randomUUID()
const started = performance.now()

try {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const server = yield* ServerProcess.start({
          hostname: "127.0.0.1",
          port: 0,
          password,
          app: { version: "test", channel: "dev" },
          database: { path: path.join(temporary, "state.sqlite") },
          config: { directory: config, project: false, claude: false },
          models: { fetch: false },
          fs: { filewatcher: false },
        })
        yield* Effect.promise(async () => {
          const backend = `http://127.0.0.1:${server.address.port}`
          const web = Bun.serve({
            hostname: "127.0.0.1",
            port: 0,
            idleTimeout: 255,
            async fetch(request) {
              const url = new URL(request.url)
              if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
                const headers = new Headers(request.headers)
                headers.set("authorization", `Basic ${btoa(`opencode:${password}`)}`)
                headers.set("accept-encoding", "identity")
                const response = await fetch(new URL(url.pathname + url.search, backend), {
                  method: request.method,
                  headers,
                  body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
                })
                const output = new Headers(response.headers)
                output.delete("content-encoding")
                output.delete("content-length")
                return new Response(response.body, { status: response.status, headers: output })
              }
              const dist = path.join(root, "packages/app/dist")
              const file = path.resolve(dist, "." + decodeURIComponent(url.pathname))
              if (file.startsWith(dist + path.sep) && (await Bun.file(file).exists()))
                return new Response(Bun.file(file))
              return new Response(Bun.file(path.join(dist, "index.html")))
            },
          })
          const browser = await chromium.launch({
            executablePath: process.env.RLZX_CHROMIUM ?? "/usr/bin/chromium",
            headless: true,
            args: ["--no-sandbox"],
          })
          try {
            const origin = `http://127.0.0.1:${web.port}`
            const response = await fetch(`${origin}/api/session`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ title: "Build Center verification", location: { directory: project } }),
            })
            const session = await response.json()
            const href = `${origin}/server/${Buffer.from(origin).toString("base64url")}/session/${session.data.id}`
            const desktop = await browser.newContext({
              viewport: { width: 1440, height: 1000 },
              colorScheme: "dark",
              serviceWorkers: "block",
              acceptDownloads: true,
            })
            const page = await desktop.newPage()
            await page.goto(href)
            await expect(page.locator('[data-component="composer-editor"]')).toBeEditable({ timeout: 30_000 })
            await page.keyboard.press("Control+Alt+b")
            const panel = page.getByRole("region", { name: "Build Center", exact: true })
            await expect(panel.getByRole("option", { name: "build · bun", exact: true })).toBeAttached({
              timeout: 15_000,
            })
            await expect(panel.getByRole("button", { name: "Build", exact: true })).toBeDisabled()
            await panel.getByRole("checkbox", { name: "I reviewed these build and lifecycle scripts" }).check()
            await panel.getByRole("button", { name: "Build", exact: true }).click()
            await expect(panel.getByLabel("Build output", { exact: true })).toContainText("BUILD COMPLETED", {
              timeout: 30_000,
            })
            await expect(panel.getByRole("status").filter({ hasText: "passed" })).toBeVisible()
            const downloading = page.waitForEvent("download")
            await panel.getByRole("button", { name: "Download", exact: true }).click()
            const download = await downloading
            const target = path.join(temporary, "downloaded.txt")
            await download.saveAs(target)
            expect(await readFile(target, "utf8")).toBe("BUILT FROM RLZX HQ")
            await page.screenshot({ path: path.join(evidence, "build-desktop.png"), fullPage: true })
            await page.reload()
            await expect(
              page
                .getByRole("region", { name: "Build Center", exact: true })
                .getByLabel("Build output", { exact: true }),
            ).toContainText("BUILD COMPLETED", { timeout: 30_000 })
            const mobile = await browser.newContext({
              viewport: { width: 390, height: 844 },
              isMobile: true,
              hasTouch: true,
              colorScheme: "light",
              serviceWorkers: "block",
            })
            const phone = await mobile.newPage()
            await phone.goto(href)
            await expect(phone.locator('[data-component="composer-editor"]')).toBeEditable({ timeout: 30_000 })
            await phone.getByRole("tab", { name: "More...", exact: true }).click()
            await phone.getByRole("button", { name: "Build Center", exact: true }).click()
            await expect(phone.locator('[data-slot="session-mobile-view-options"]')).toBeHidden()
            await expect(
              phone
                .getByRole("region", { name: "Build Center", exact: true })
                .getByLabel("Build output", { exact: true }),
            ).toContainText("BUILD COMPLETED", { timeout: 30_000 })
            await phone.screenshot({ path: path.join(evidence, "build-mobile.png"), fullPage: true })
            console.log(
              "PASS real UI build, script approval guard, log, exact artifact download, reload history and touch mobile layout",
            )
            console.log(
              JSON.stringify({
                elapsedMs: Math.round(performance.now() - started),
                peakRss: process.resourceUsage().maxRSS,
                paidModelTrials: "not run",
              }),
            )
          } finally {
            await browser.close()
            await web.stop(true)
          }
        })
      }),
    ),
  )
} finally {
  await rm(temporary, { recursive: true, force: true })
}
