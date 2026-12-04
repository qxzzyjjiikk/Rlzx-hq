import { ReasoningActivity, type ReasoningActivityProps } from "../../components/reasoning-activity"
import { PacedMarkdown } from "../../message/message-content"

export function ThoughtRow(props: Omit<ReasoningActivityProps, "renderContent">) {
  return (
    <ReasoningActivity
      {...props}
      renderContent={() => <PacedMarkdown text={props.content.text} cacheKey={props.id} streaming={props.streaming} />}
    />
  )
}
