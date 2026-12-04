import { For, Show } from "solid-js"
import { Icon } from "@opencode/ui/icon"
import { useLanguage } from "@/runtime/i18n/language"
import type { ComposerModel } from "@/composer/model"
import { RlzxBrand } from "./brand"

const starters = [
  { label: "rlzx.starter.explore", prompt: "rlzx.starter.explore.prompt", icon: "magnifying-glass" },
  { label: "rlzx.starter.plan", prompt: "rlzx.starter.plan.prompt", icon: "branch" },
  { label: "rlzx.starter.fix", prompt: "rlzx.starter.fix.prompt", icon: "code" },
] as const

export function RlzxWelcome() {
  const language = useLanguage()

  return (
    <header class="rlzx-welcome">
      <RlzxBrand />
      <h1>{language.t("rlzx.welcome.title")}</h1>
      <p>{language.t("rlzx.welcome.description")}</p>
    </header>
  )
}

export function RlzxStarters(props: { composer: ComposerModel }) {
  const language = useLanguage()

  return (
    <Show when={props.composer.mode() === "normal" && !props.composer.value().trim()}>
      <nav class="rlzx-starters" aria-label={language.t("rlzx.starter.label")}>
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
