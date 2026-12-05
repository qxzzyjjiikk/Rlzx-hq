/**
 * The app's "think in Thai" setting. The app stamps each prompt it sends with `metadata.rlzx.thinkLanguage`; Core
 * stores that on the user message and hands it to context hooks without sending it to the model. The latest user
 * message decides, so turning the setting off takes effect from the next prompt.
 */

export const thaiThinking = `[RLZX language]
Write your reasoning and thinking in Thai (ภาษาไทย). Keep code, identifiers, commands, file paths, error text and quoted output exactly as they are. Reply in the language the user writes in.`

type Message = { readonly role: string; readonly metadata?: Record<string, unknown> }

/** The thinking language the latest user message asked for, if the app set one. */
export function requestedThinkLanguage(messages: ReadonlyArray<Message>) {
  const user = messages.filter((message) => message.role === "user").at(-1)
  const rlzx = user?.metadata?.rlzx
  if (typeof rlzx !== "object" || rlzx === null) return undefined
  const value = (rlzx as { thinkLanguage?: unknown }).thinkLanguage
  return value === "th" ? value : undefined
}
