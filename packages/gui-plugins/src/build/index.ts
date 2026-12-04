import { Plugin } from "@opencode/plugin/gui"

export default Plugin.define({
  i18n: {
    en: {
      title: "Build Center",
      open: "Open Build Center",
      build: "Build",
      refresh: "Refresh",
      cancel: "Cancel build",
      review: "I reviewed these build and lifecycle scripts",
      profiles: "Build profile",
      history: "Build history",
      empty: "No build or pack scripts found in this folder's package.json.",
      saved: "Build uses files saved on the server. Save your editor changes first.",
      artifacts: "Build artifacts",
      logs: "Build output",
      logHint:
        "Output preview is bounded. Earlier output remains in the server's shell log while retained.",
      loading: "Loading build information…",
      retry: "Retry",
      pending: "Working…",
      download: "Download",
      noArtifacts:
        "No fresh output captured. Only changed files in dist, build or out, up to 10 MiB per file and 32 MiB per run, are captured.",
      noRuns: "No builds yet.",
      limitations: "A passed build confirms this command on the recorded source. It does not imply all tests passed.",
    },
  },
})
