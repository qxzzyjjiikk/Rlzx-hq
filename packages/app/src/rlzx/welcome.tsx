import { For, Show } from "solid-js"
import { useTheme } from "@opencode/ui/theme/context"
import { Icon } from "@opencode/ui/icon"
import { useLanguage } from "@/runtime/i18n/language"
import type { ComposerModel } from "@/composer/model"
import { RlzxMark } from "./brand"
import { useRlzxSidebarActions } from "./sidebar-actions"
import { RlzxAlien, createAlien, useAlienCaption } from "./alien"

const starters = [
  { label: "rlzx.starter.explore", prompt: "rlzx.starter.explore.prompt", icon: "magnifying-glass" },
  { label: "rlzx.starter.plan", prompt: "rlzx.starter.plan.prompt", icon: "branch" },
  { label: "rlzx.starter.fix", prompt: "rlzx.starter.fix.prompt", icon: "check" },
] as const

export function RlzxWelcome(props: { typing?: boolean }) {
  const language = useLanguage()
  const theme = useTheme()

  return (
    <Show
      when={theme.themeId() === "rlzx-alien"}
      fallback={
        <header class="rlzx-welcome">
          <RlzxMark />
          <h1>{language.t("rlzx.welcome.title")}</h1>
        </header>
      }
    >
      <AlienWelcome typing={!!props.typing} />
    </Show>
  )
}

// Only the RLZX theme has the alien: it lands from a UFO, greets by the time of day, dances when poked, listens while
// something is typed and gets sleepy late at night.
function AlienWelcome(props: { typing: boolean }) {
  const language = useLanguage()
  const alien = createAlien(() => props.typing)
  const caption = useAlienCaption(alien.mood, alien.hour)

  return (
    <header class="rlzx-welcome" data-alien>
      <RlzxAlien mood={alien.mood()} onPoke={alien.poke} />
      <h1 aria-live="polite">{caption() ?? language.t("rlzx.welcome.title")}</h1>
    </header>
  )
}

export function RlzxStarters(props: { composer: ComposerModel }) {
  const language = useLanguage()
  const workspace = useRlzxSidebarActions()

  return (
    <Show when={props.composer.mode() === "normal" && !props.composer.value().trim()}>
      <nav class="rlzx-starters" aria-label={language.t("rlzx.starter.label")}>
        <button type="button" data-action="starter-code" onClick={workspace.code}>
          <Icon name="code" size="normal" />
          <span>{language.t("rlzx.nav.code")}</span>
        </button>
        <For each={starters}>
          {(starter) => (
            <button
              type="button"
              disabled={props.composer.view.draftOnly}
              onClick={() => {
                props.composer.onInput(language.t(starter.prompt))
                props.composer.restoreFocus()
              }}
            >
              <Icon name={starter.icon} size="normal" />
              <span>{language.t(starter.label)}</span>
            </button>
          )}
        </For>
      </nav>
    </Show>
  )
}
