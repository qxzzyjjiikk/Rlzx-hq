type ConsoleTransport<T> = {
  level: string | false
  writeFn(options: T): void
}

const protectedTransports = new WeakSet<object>()

// A desktop launched from a terminal can outlive that terminal. electron-log
// calls writeFn directly for internal errors, bypassing the transport level.
export function protectConsoleTransport<T>(transport: ConsoleTransport<T>, packaged: boolean) {
  if (protectedTransports.has(transport)) {
    if (packaged) transport.level = false

    return
  }

  protectedTransports.add(transport)
  const writeConsole = transport.writeFn.bind(transport)
  transport.writeFn = (options) => {
    try {
      writeConsole(options)
    } catch (cause) {
      if (!isUnavailableOutput(cause)) throw cause
      transport.level = false
    }
  }

  if (packaged) transport.level = false
}

function isUnavailableOutput(cause: unknown) {
  return cause instanceof Error && "code" in cause && (cause.code === "EPIPE" || cause.code === "EIO")
}
