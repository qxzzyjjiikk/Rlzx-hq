// Filesystems cap one name at 255 bytes, and a Thai letter takes three. Staying under 200 leaves room for those that
// count differently, so the server never has to refuse the name.
const MAX_NAME_BYTES = 200
// A longer "extension" is part of the name, not a type worth keeping.
const MAX_EXTENSION_BYTES = 16

const encoder = new TextEncoder()
const size = (text: string) => encoder.encode(text).length

/** The name an upload is stored under on the server: a long name keeps its extension and loses the end of its stem. */
export function uploadFileName(name: string) {
  if (size(name) <= MAX_NAME_BYTES) return name
  const dot = name.lastIndexOf(".")
  const extension = dot > 0 && size(name.slice(dot)) <= MAX_EXTENSION_BYTES ? name.slice(dot) : ""
  let stem = ""

  for (const letter of name.slice(0, name.length - extension.length)) {
    if (size(stem + letter + extension) > MAX_NAME_BYTES) break
    stem += letter
  }

  return stem + extension
}
