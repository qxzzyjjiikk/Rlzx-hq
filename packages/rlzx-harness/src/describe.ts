/**
 * Asks the model to say, in one short sentence, what each shell command is for. The app shows it as the command's
 * label ("Run the harness tests"). The field is optional: Core's input decoding drops keys it does not know, so the
 * command runs unchanged, while the stored call keeps what the model sent. Without it the app falls back to its own
 * label for the command.
 */

const english =
  'One short sentence telling the user what this command does, for example "Run the harness tests". No quotes or trailing punctuation.'
const thai = `${english} Write it in Thai, for example "รันเทสต์ของส่วนเสริม harness".`

type Tools = Record<string, { description: string; input: unknown }>

/** Adds the optional `description` argument to the shell tool's schema in place. Returns whether it changed. */
export function addShellDescription(tools: Tools, inThai: boolean) {
  const schema = tools.shell?.input

  if (typeof schema !== "object" || schema === null) return false

  const properties = (schema as { properties?: unknown }).properties

  if (typeof properties !== "object" || properties === null || Array.isArray(properties)) return false
  if ("description" in properties) return false

  Object.assign(properties, { description: { type: "string", description: inThai ? thai : english } })

  return true
}
