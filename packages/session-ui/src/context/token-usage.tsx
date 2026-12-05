import { createContext, useContext, type ParentProps } from "solid-js"

const context = createContext<{ readonly enabled: boolean }>()

/**
 * Shows each model step's token usage and a turn's total with its breakdown. Without this provider, or while `enabled`
 * is false, no usage shows.
 */
export function TokenUsageProvider(props: ParentProps<{ enabled: boolean }>) {
  return (
    <context.Provider
      value={{
        get enabled() {
          return props.enabled
        },
      }}
    >
      {props.children}
    </context.Provider>
  )
}

export const useTokenUsage = () => useContext(context)
