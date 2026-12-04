import { serverAddress } from "@/servers/connect/pairing"

export function serverUrls(current: string, advertised: readonly string[]) {
  return [
    ...new Set(
      [current, ...advertised].flatMap((value) => {
        const url = serverAddress(value)

        if (!url || ["0.0.0.0", "[::]"].includes(new URL(url).hostname)) return []

        return [url]
      }),
    ),
  ]
}

export function localServer(url: string) {
  const hostname = new URL(url).hostname.replace(/\.$/, "")

  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "[::1]" ||
    /^127(?:\.\d+){3}$/.test(hostname)
  )
}

type Ready = {
  type: "ready"
  attempt: number
  urls: string[]
  selected: string
  pairing: { type: "idle" | "loading" | "error" } | { type: "ready"; code: string; expiresAt: number }
}

export type ServerState = { type: "loading" | "error"; attempt: number } | Ready | { type: "disposed" }

export type ServerEvent =
  | { type: "load" }
  | { type: "loaded"; attempt: number; current: string; urls: readonly string[] }
  | { type: "failed"; attempt: number }
  | { type: "select"; url: string }
  | { type: "pair" }
  | { type: "paired"; attempt: number; code: string; expiresAt: number }
  | { type: "pair.failed"; attempt: number }
  | { type: "expired"; now: number }
  | { type: "dispose" }

export function transitionServer(state: ServerState, event: ServerEvent): ServerState {
  if (event.type === "dispose") return { type: "disposed" }

  if (state.type === "disposed") return state

  if (event.type === "load") return { type: "loading", attempt: state.attempt + 1 }

  if (event.type === "loaded") {
    if (state.type !== "loading" || event.attempt !== state.attempt) return state
    const urls = serverUrls(event.current, event.urls)

    return urls.length
      ? { type: "ready", attempt: state.attempt, urls, selected: urls[0], pairing: { type: "idle" } }
      : { type: "error", attempt: state.attempt }
  }

  if (event.type === "failed")
    return state.type === "loading" && state.attempt === event.attempt
      ? { type: "error", attempt: state.attempt }
      : state

  if (state.type !== "ready") return state

  if (event.type === "select") return state.urls.includes(event.url) ? { ...state, selected: event.url } : state

  if (event.type === "pair")
    return state.pairing.type === "loading"
      ? state
      : { ...state, attempt: state.attempt + 1, pairing: { type: "loading" } }

  if (event.type === "paired") {
    if (state.pairing.type !== "loading" || state.attempt !== event.attempt) return state

    return /^[A-Za-z0-9_-]+$/.test(event.code) && Number.isFinite(event.expiresAt)
      ? { ...state, pairing: { type: "ready", code: event.code, expiresAt: event.expiresAt } }
      : { ...state, pairing: { type: "error" } }
  }

  if (event.type === "pair.failed")
    return state.pairing.type === "loading" && state.attempt === event.attempt
      ? { ...state, pairing: { type: "error" } }
      : state

  if (event.type === "expired" && state.pairing.type === "ready" && event.now >= state.pairing.expiresAt)
    return { ...state, pairing: { type: "idle" } }

  return state
}

export function pairingUrl(state: ServerState) {
  if (state.type !== "ready" || state.pairing.type !== "ready") return

  return new URL(`/auth/connect/${state.pairing.code}`, state.selected).href
}
