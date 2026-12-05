/**
 * Append a note to a completed result, leaving its other fields untouched. A result without content is shown to the
 * model as its stringified `output`, so that text is made explicit first.
 */
export const attachText = <
  Result extends { readonly content?: string | ReadonlyArray<unknown>; readonly output?: unknown },
>(
  result: Result,
  note: string,
): Result => {
  const content = result.content
  if (typeof content === "string") return { ...result, content: `${content}\n\n${note}` }
  if (Array.isArray(content) && content.length > 0) return { ...result, content: [...content, { type: "text", text: note }] }
  if (result.output === undefined) return result
  const shown = typeof result.output === "string" ? result.output : (JSON.stringify(result.output) ?? String(result.output))
  return { ...result, content: [{ type: "text", text: shown }, { type: "text", text: note }] }
}
