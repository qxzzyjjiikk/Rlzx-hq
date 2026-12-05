import { Icon, type IconProps } from "@opencode/ui/icon"
import { Spinner } from "@opencode/ui/spinner"
import "./tool-activity-icon.css"

/** The glyph stays identifiable while its existing execution state controls motion. */
export function ToolActivityIcon(props: { name: IconProps["name"]; active: boolean }) {
  const name = () => {
    if (props.name === "glasses") return "book-open"
    if (props.name === "magnifying-glass-menu") return "magnifying-glass"
    return props.name
  }

  return (
    <span
      data-component="tool-activity-icon"
      data-kind={name()}
      data-active={props.active ? "true" : "false"}
      aria-hidden="true"
    >
      <Icon name={name()} size="normal" />
    </span>
  )
}

/** A small orbiting activity cue beside the label, leaving the tool glyph legible. One element, no CSS animation. */
export function ToolActivityDots() {
  return <Spinner variant="orbit" data-component="tool-activity-dots" width={14} aria-hidden="true" />
}
