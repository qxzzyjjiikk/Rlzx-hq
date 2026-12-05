import { Button } from "@opencode/ui/button"
import { Icon } from "@opencode/ui/icon"
import { Dialog, DialogBody, DialogHeader, DialogTitle } from "@opencode/ui/dialog"
import { useDialog } from "@opencode/ui/context/dialog"
import { Tabs } from "@opencode/ui/tabs"
import {
  createEffect,
  ErrorBoundary,
  For,
  on,
  onCleanup,
  Show,
  type ComponentProps,
  type JSX,
  type ParentProps,
} from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import { ErrorPage } from "@/shell/errors/error"
import { CollapsedSidebarToggleSpace } from "@/shell/sidebar-toggle"
import { RlzxBrand, RlzxMark } from "@/rlzx/brand"
import { useSettingsSurface } from "./surface"
import { SettingsSearch } from "./search"
import { trackTabHeader } from "./tab-header"
import "./search.css"

type SettingsNavItem = {
  value: string
  label: string
  icon: ComponentProps<typeof Icon>["name"]
  disabled?: boolean
  onPrefetch?: () => void
}

export type SettingsNavGroup = {
  label?: string
  action?: JSX.Element
  items: readonly SettingsNavItem[]
}

// Tabs make a panel with nothing to Tab to a Tab stop of its own, which rings the whole page and does nothing.
export function SettingsPanel(props: ParentProps<{ value: string; class?: string }>) {
  return (
    <Tabs.Content
      value={props.value}
      class={props.class ? `settings-panel ${props.class}` : "settings-panel"}
      tabIndex={-1}
    >
      {props.children}
    </Tabs.Content>
  )
}

export function SettingsNavigation(props: {
  value: string
  groups: readonly SettingsNavGroup[]
  backLabel: string
  onBack: () => void
  onChange: (value: string) => void
  mobileAction?: JSX.Element
  children: JSX.Element
}) {
  const surface = useSettingsSurface()
  const searchable = () => surface.view().type === "root"
  const language = useLanguage()
  const dialog = useDialog()

  const back = () => {
    if (surface.search.canReturn()) return surface.search.back()
    props.onBack()
  }

  const backLabel = () => (surface.search.canReturn() ? language.t("settings.backToSettings") : props.backLabel)

  const current = () => props.groups.flatMap((group) => group.items).find((item) => item.value === props.value)

  const change = (value: string) => {
    surface.search.clear()
    props.onChange(value)
  }

  const openSections = () =>
    dialog.show(() => (
      <Dialog fit class="rlzx-settings-chooser">
        <DialogHeader>
          <DialogTitle>{language.t("rlzx.settings.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody class="rlzx-settings-chooser-body">
          <RlzxBrand />
          <p class="rlzx-settings-intro">{language.t("rlzx.settings.description")}</p>
          <For each={props.groups}>
            {(group) => (
              <section class="rlzx-settings-category">
                <Show when={group.label}>
                  <h3>{group.label}</h3>
                </Show>
                <div class="rlzx-settings-grid">
                  <For each={group.items}>
                    {(item) => (
                      <button
                        type="button"
                        class="rlzx-settings-tile"
                        disabled={item.disabled}
                        aria-current={item.value === props.value ? "page" : undefined}
                        onClick={() => {
                          dialog.close()
                          change(item.value)
                        }}
                        onPointerEnter={(event) => {
                          if (!item.disabled && event.pointerType !== "touch") item.onPrefetch?.()
                        }}
                        onFocus={() => !item.disabled && item.onPrefetch?.()}
                      >
                        <span class="rlzx-settings-tile-icon">
                          <Icon name={item.icon} />
                        </span>
                        <span>{item.label}</span>
                        <Icon name="chevron-right" />
                      </button>
                    )}
                  </For>
                </div>
              </section>
            )}
          </For>
        </DialogBody>
      </Dialog>
    ))

  let root: HTMLDivElement | undefined

  // In the wide layout every page shares this scroller, so a newly opened page starts at its top. The scroll offset is
  // DOM state, and a page opens from tabs, search, links between pages and history, so this follows the selected page
  // instead of one event handler.
  createEffect(
    on(
      () => props.value,
      () => root?.scrollTo({ top: 0 }),
      { defer: true },
    ),
  )

  // Each page renders its own header, so it is found again once the selected page has mounted.
  createEffect(
    on(
      () => props.value,
      () => {
        let release: (() => void) | undefined

        const frame = requestAnimationFrame(() => {
          const header = root?.querySelector<HTMLElement>(".settings-content .settings-tab-header")

          if (root && header) release = trackTabHeader(root, header)
        })

        onCleanup(() => {
          cancelAnimationFrame(frame)
          release?.()
        })
      },
    ),
  )

  return (
    <Tabs ref={root} orientation="vertical" variant="settings" value={props.value} onChange={change} class="settings">
      <div class="settings-mobile-nav">
        <div class="flex min-w-0 items-center">
          {/* Starts after the shell's 8px inset and this row's 16px padding. Its 32px height makes the row 48px tall,
              like the session header, so the back button centers on the collapsed sidebar toggle's line. */}
          <CollapsedSidebarToggleSpace start={24} class="h-8" />
          <button type="button" class="settings-back" onClick={back} aria-label={backLabel()}>
            <Icon name="arrow-left" class="settings-back-icon" />
            <span>{backLabel()}</span>
          </button>
        </div>
        <div class="rlzx-settings-mobile-identity">
          <RlzxMark />
          <span>
            <strong>{language.t("rlzx.brand.name")}</strong>
            <small>{current()?.label}</small>
          </span>
        </div>
        <div class="settings-mobile-actions">
          {props.mobileAction}
          <Button
            size="normal"
            variant="ghost"
            class="settings-mobile-menu-trigger rlzx-settings-open"
            onClick={openSections}
            aria-label={language.t("rlzx.settings.all")}
          >
            <Icon name="grid-plus" />
          </Button>
        </div>
      </div>
      <aside class="settings-sidebar" data-searchable={searchable()}>
        <div class="settings-nav">
          <div class="rlzx-settings-sidebar-brand">
            <RlzxBrand />
          </div>
          <button type="button" class="settings-back" onClick={back}>
            <Icon name="arrow-left" class="settings-back-icon" />
            <span>{backLabel()}</span>
          </button>
          <Show when={searchable()}>
            <SettingsSearch />
          </Show>
          <Show when={!searchable() || !surface.search.active()}>
            <Tabs.List class="settings-nav-groups" data-scrollable>
              <For each={props.groups}>
                {(group) => (
                  <div class="settings-nav-group">
                    <Show when={group.label || group.action}>
                      <div class="settings-nav-group-header" data-component="settings-nav-group-header">
                        <span>{group.label}</span>
                        {group.action}
                      </div>
                    </Show>
                    <For each={group.items}>
                      {(item) => (
                        <Tabs.Trigger
                          value={item.value}
                          data-nav={item.value}
                          disabled={item.disabled}
                          onPointerEnter={(event: PointerEvent) => {
                            if (item.disabled || event.pointerType === "touch") return
                            item.onPrefetch?.()
                          }}
                          onFocus={() => !item.disabled && item.onPrefetch?.()}
                        >
                          <Icon name={item.icon} />
                          {item.label}
                        </Tabs.Trigger>
                      )}
                    </For>
                  </div>
                )}
              </For>
            </Tabs.List>
          </Show>
        </div>
      </aside>
      <div class="settings-content">
        <ErrorBoundary
          fallback={(error, reset) => {
            // Keep a failed page inside the content area; choosing another page renders it again.
            createEffect(on(() => props.value, reset, { defer: true }))

            return <ErrorPage error={error} />
          }}
        >
          {props.children}
        </ErrorBoundary>
      </div>
    </Tabs>
  )
}
