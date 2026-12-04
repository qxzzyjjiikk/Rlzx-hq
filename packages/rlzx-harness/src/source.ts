import { isUtf8 } from "node:buffer"
import { constants } from "node:fs"
import { lstat, open } from "node:fs/promises"
import { basename } from "node:path"
import { scopedPath } from "./repository"
import { createHash } from "node:crypto"

export const credential =
  /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:api[_-]?key|access[_-]?token|password|secret)\s*[:=]\s*["']?[^\s"']{4,}|\b(?:sk-|ccsk-|ghp_|github_pat_)[A-Za-z0-9_-]{12,}/i
export const sensitivePath = (file: string) =>
  /^(?:\.env(?:$|\.)|\.npmrc$|\.pypirc$|auth\.json$|credentials(?:\.json)?$|id_(?:rsa|ed25519)$)|\.(?:pem|key|p12|pfx)$/i.test(
    basename(file),
  )
const maxFileBytes = 256 * 1024

export async function sourceInfo(root: string, file: string, maximum = maxFileBytes) {
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 1024 * 1024)
    throw new Error("Source read limit must be 1–1048576 bytes")
  if (sensitivePath(file)) throw new Error("Sensitive source is excluded")
  const checked = await scopedPath(root, file)
  if (sensitivePath(checked)) throw new Error("Sensitive source is excluded")
  const info = await lstat(checked, { bigint: true })
  if (!info.isFile() || info.size > BigInt(maximum))
    throw new Error(`Source must be a regular file of at most ${maximum / 1024} KiB`)
  return {
    file: checked,
    version: `${info.dev}:${info.ino}:${info.size}:${info.mtimeNs}:${info.ctimeNs}`,
    size: Number(info.size),
  }
}

/** Bounded UTF-8 read; static symlink escapes and commonly named credentials are excluded. */
export async function readSource(
  root: string,
  file: string,
  signal?: AbortSignal,
  options?: { budget?: number; onRead?: (bytes: number) => void; maximum?: number },
) {
  signal?.throwIfAborted()
  const maximum = options?.maximum ?? maxFileBytes
  const info = await sourceInfo(root, file, maximum)
  const budget = Math.min(maximum, options?.budget ?? maximum)
  if (info.size > budget) throw new Error("Source exceeds the remaining read budget")
  const handle = await open(info.file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const bytes = Buffer.alloc(budget + 1)
    let length = 0
    while (length < bytes.length) {
      signal?.throwIfAborted()
      const read = await handle.read(bytes, length, bytes.length - length, null)
      if (!read.bytesRead) break
      length += read.bytesRead
      options?.onRead?.(read.bytesRead)
    }
    if (length > budget) throw new Error("Source exceeds the read budget")
    const value = bytes.subarray(0, length)
    if (!isUtf8(value) || value.includes(0)) throw new Error("Source is not UTF-8 text")
    const text = value.toString("utf8")
    if (credential.test(text)) throw new Error("Source may contain a credential and is excluded")
    const current = await sourceInfo(root, file, maximum)
    if (current.version !== info.version) throw new Error("Source changed while reading; retry retrieval")
    return { ...current, text, hash: createHash("sha256").update(value).digest("hex") }
  } finally {
    await handle.close()
  }
}
