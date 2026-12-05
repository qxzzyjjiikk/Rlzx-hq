import { For, Show } from "solid-js"
import { SiteIcon } from "../../sources/site-icon"
import "./search-sources.css"

const shown = 4

/** A search's result sites as small chips under its row, so what it found shows without opening it. */
export function SearchSources(props: { urls: string[] }) {
  const hosts = () => {
    const seen = new Map<string, { site: string; host: string }>()

    props.urls.forEach((url) => {
      const host = hostOf(url)

      if (host && !seen.has(host)) seen.set(host, { site: host.replace(/^www\./, ""), host })
    })

    return [...seen.values()]
  }

  return (
    <Show when={hosts().length > 0}>
      <div data-component="search-sources">
        <For each={hosts().slice(0, shown)}>
          {(item) => (
            <span data-slot="search-source">
              <SiteIcon site={item.site} host={item.host} mode="letters" />
              {item.site}
            </span>
          )}
        </For>
        <Show when={hosts().length > shown}>
          <span data-slot="search-source">+{hosts().length - shown}</span>
        </Show>
      </div>
    </Show>
  )
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname
  } catch {
    return undefined
  }
}
