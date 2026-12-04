import { createSignal, onCleanup, onMount } from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import {
  ALIEN_PHASE_MS,
  INITIAL_ALIEN_STATE,
  alienGreeting,
  alienMood,
  transitionAlien,
  type AlienEffect,
  type AlienEvent,
  type AlienMood,
  type AlienState,
} from "./alien-machine"

/** The caption under the alien for its mood; `undefined` leaves the screen's own title. */
export function useAlienCaption(mood: () => AlienMood, hour: () => number) {
  const language = useLanguage()

  return () => {
    const value = mood()

    if (value === "dance") return language.t("rlzx.alien.dance")
    if (value === "listen") return language.t("rlzx.alien.listen")
    if (value === "sleepy") return language.t("rlzx.alien.sleepy")
    if (value === "idle") return undefined

    return language.t(`rlzx.alien.${alienGreeting(hour())}`)
  }
}

/** Drives the alien's phases; the mood also depends on whether the person is typing and on the hour. */
export function createAlien(typing: () => boolean) {
  const [state, setState] = createSignal<AlienState>(INITIAL_ALIEN_STATE)
  // Read once: the alien does not need to notice midnight passing while the screen is open.
  const [hour] = createSignal(new Date().getHours())
  let timer: ReturnType<typeof setTimeout> | undefined

  const dispatch = (event: AlienEvent) => {
    const next = transitionAlien(state(), event)

    if (next.state !== state()) setState(next.state)
    next.effects.forEach(run)
  }

  function run(effect: AlienEffect) {
    clearTimeout(timer)
    if (effect.type === "timer.start") {
      timer = setTimeout(() => dispatch({ type: "timer.elapsed", attempt: effect.attempt }), effect.ms)
    }
  }

  onMount(() => run({ type: "timer.start", attempt: INITIAL_ALIEN_STATE.attempt, ms: ALIEN_PHASE_MS.arriving }))
  onCleanup(() => dispatch({ type: "disposed" }))

  return {
    hour,
    mood: () => alienMood(state(), { typing: typing(), hour: hour() }),
    poke: () => dispatch({ type: "poked" }),
  }
}

// The silhouette of the alien body, also used for its glow and outline.
const BODY =
  "M256 104 C322 104 356 154 364 212 C368 242 376 258 402 270 C434 285 446 310 437 332 C428 354 402 358 380 361 C360 364 349 374 337 396 C318 430 290 450 256 450 C222 450 194 430 175 396 C163 374 152 364 132 361 C110 358 84 354 75 332 C66 310 78 285 110 270 C136 258 144 242 148 212 C156 154 190 104 256 104 Z"

export function RlzxAlien(props: { mood: AlienMood; onPoke: () => void }) {
  const language = useLanguage()

  return (
    <button
      type="button"
      class="rlzx-alien"
      data-mood={props.mood}
      aria-label={language.t("rlzx.alien.poke")}
      onClick={props.onPoke}
    >
      <svg viewBox="0 -60 512 600" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="rlzx-al-fill" x1=".15" y1="0" x2=".85" y2="1">
            <stop offset="0" stop-color="#c6ff4d" />
            <stop offset=".5" stop-color="#3ee08f" />
            <stop offset="1" stop-color="#0ea5a5" />
          </linearGradient>
          <radialGradient id="rlzx-al-bulb" cx=".4" cy=".35" r=".7">
            <stop offset="0" stop-color="#fff" />
            <stop offset=".35" stop-color="#c6ff4d" />
            <stop offset="1" stop-color="#3ee08f" />
          </radialGradient>
          <linearGradient id="rlzx-al-ring" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#0ea5a5" />
            <stop offset=".5" stop-color="#fff" />
            <stop offset="1" stop-color="#c6ff4d" />
          </linearGradient>
          <linearGradient id="rlzx-al-eye" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#0b0c2a" />
            <stop offset="1" stop-color="#03030f" />
          </linearGradient>
          <linearGradient id="rlzx-al-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#c6ff4d" stop-opacity=".55" />
            <stop offset="1" stop-color="#c6ff4d" stop-opacity="0" />
          </linearGradient>
          <clipPath id="rlzx-al-lower">
            <rect x="-200" y="330" width="900" height="400" />
          </clipPath>
          <filter id="rlzx-al-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <filter id="rlzx-al-soft" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
        </defs>
        <g class="rlzx-al-ufo">
          <polygon points="196,-6 316,-6 400,500 112,500" fill="url(#rlzx-al-beam)" class="rlzx-al-beam" />
          <ellipse cx="256" cy="-14" rx="86" ry="22" fill="#9fb4c8" />
          <ellipse cx="256" cy="-26" rx="44" ry="20" fill="#d6fff0" opacity=".85" />
          <ellipse cx="256" cy="-12" rx="86" ry="8" fill="none" stroke="#c6ff4d" stroke-width="3" />
        </g>
        <ellipse class="rlzx-al-shadow" cx="256" cy="520" rx="120" ry="16" fill="#000" opacity=".55" filter="url(#rlzx-al-soft)" />
        <g class="rlzx-al-body">
          <ellipse cx="256" cy="330" rx="225" ry="48" fill="none" stroke="url(#rlzx-al-ring)" stroke-width="12" opacity=".5" />
          <g class="rlzx-al-ant">
            <path d="M226 116 Q207 70 188 50" fill="none" stroke="url(#rlzx-al-fill)" stroke-width="11" stroke-linecap="round" />
            <circle cx="188" cy="46" r="15" fill="url(#rlzx-al-bulb)" />
          </g>
          <g class="rlzx-al-ant">
            <path d="M286 116 Q305 70 324 50" fill="none" stroke="url(#rlzx-al-fill)" stroke-width="11" stroke-linecap="round" />
            <circle cx="324" cy="46" r="15" fill="url(#rlzx-al-bulb)" />
          </g>
          <path d={BODY} fill="url(#rlzx-al-fill)" opacity=".5" filter="url(#rlzx-al-glow)" />
          <path d={BODY} fill="url(#rlzx-al-fill)" />
          <path d={BODY} fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="3" />
          <g class="rlzx-al-eyes">
            <g transform="rotate(32 210 238)">
              <ellipse cx="210" cy="238" rx="42" ry="24" fill="url(#rlzx-al-eye)" />
              <ellipse cx="218" cy="231" rx="9" ry="5.5" fill="#fff" />
            </g>
            <g transform="rotate(-32 302 238)">
              <ellipse cx="302" cy="238" rx="42" ry="24" fill="url(#rlzx-al-eye)" />
              <ellipse cx="310" cy="231" rx="9" ry="5.5" fill="#fff" />
            </g>
          </g>
          <g class="rlzx-al-lids">
            <path d="M178 246 Q210 232 242 246" stroke="#06231b" stroke-width="9" fill="none" stroke-linecap="round" />
            <path d="M270 246 Q302 232 334 246" stroke="#06231b" stroke-width="9" fill="none" stroke-linecap="round" />
          </g>
          <g clip-path="url(#rlzx-al-lower)">
            <ellipse class="rlzx-al-ring" cx="256" cy="330" rx="225" ry="48" fill="none" stroke="url(#rlzx-al-ring)" stroke-width="12" />
          </g>
        </g>
      </svg>
      <span class="rlzx-al-mark rlzx-al-wave" aria-hidden="true">
        👋
      </span>
      <span class="rlzx-al-mark rlzx-al-bang" aria-hidden="true">
        !
      </span>
      <span class="rlzx-al-mark rlzx-al-note" aria-hidden="true">
        ♫
      </span>
      <span class="rlzx-al-mark rlzx-al-zzz" aria-hidden="true">
        zZ
      </span>
    </button>
  )
}
