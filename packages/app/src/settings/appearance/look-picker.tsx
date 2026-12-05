import { Component, createMemo, For } from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import type { AppearanceSettingsController } from "@/settings/general/controllers"
import { currentLook, lookSettings, lookSwatches, looks, type Look } from "./look"
import "./look-picker.css"

const labels = {
  dark: { title: "settings.appearance.look.dark.title", description: "settings.appearance.look.dark.description" },
  light: { title: "settings.appearance.look.light.title", description: "settings.appearance.look.light.description" },
  rlzx: { title: "settings.appearance.look.rlzx.title", description: "settings.appearance.look.rlzx.description" },
} as const satisfies Record<Look, { title: string; description: string }>

/** Dark, Light or RLZX in one click: each picks a theme and a color scheme together. */
export const LookPicker: Component<{ appearance: AppearanceSettingsController }> = (props) => {
  const language = useLanguage()

  const current = createMemo(() => currentLook(props.appearance.theme.current()?.id, props.appearance.scheme.current()))

  const choose = (look: Look) => {
    props.appearance.scheme.select(lookSettings[look].scheme)
    props.appearance.theme.select({ id: lookSettings[look].theme })
  }

  return (
    <div data-component="look-picker" role="radiogroup" aria-label={language.t("settings.appearance.look.title")}>
      <For each={looks}>
        {(look) => (
          <button
            type="button"
            role="radio"
            aria-checked={current() === look}
            data-action={`settings-look-${look}`}
            data-look={look}
            data-selected={current() === look ? "" : undefined}
            onClick={() => choose(look)}
          >
            <span
              data-slot="look-preview"
              aria-hidden="true"
              style={{
                "--look-background": lookSwatches[look].background,
                "--look-surface": lookSwatches[look].surface,
                "--look-accent": lookSwatches[look].accent,
                "--look-text": lookSwatches[look].text,
              }}
            >
              <span data-slot="look-bubble" />
              <span data-slot="look-line" />
              <span data-slot="look-line" data-short />
              <span data-slot="look-dot" />
            </span>
            <span data-slot="look-title">{language.t(labels[look].title)}</span>
            <span data-slot="look-description">{language.t(labels[look].description)}</span>
          </button>
        )}
      </For>
    </div>
  )
}
