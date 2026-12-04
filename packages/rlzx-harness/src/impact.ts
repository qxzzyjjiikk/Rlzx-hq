import { dirname } from "node:path"

type Package = { path: string; name?: string; dependencies: string[] }
const slash = (path: string) => path.replaceAll("\\", "/")

/** A conservative manifest graph. It supplements source inspection; it is not a symbol-level proof of impact. */
export function impact(packages: Package[], changed: { path: string }[], complete: boolean) {
  const nodes = packages.map((pkg) => ({ ...pkg, path: slash(pkg.path), directory: dirname(slash(pkg.path)) }))
  const byName = new Map(nodes.flatMap((node) => node.name ? [[node.name, node] as const] : []))
  const byPath = new Map(nodes.map((node) => [node.path, node]))
  const owners = [...nodes].sort((a, b) => b.directory.length - a.directory.length)
  const dependents = new Map<string, Set<string>>()
  for (const node of nodes) {
    for (const dependency of node.dependencies) {
      if (!byName.has(dependency)) continue
      const paths = dependents.get(dependency) ?? new Set<string>()
      paths.add(node.path)
      dependents.set(dependency, paths)
    }
  }
  const unique = new Set(nodes.flatMap((node) => node.name ? [node.name] : []))
  const named = nodes.filter((node) => node.name)
  const global = changed.some(({ path }) => /^(package\.json|bun\.lockb?|pnpm-lock\.yaml|package-lock\.json|yarn\.lock|tsconfig[^/]*\.json|turbo\.json|AGENTS\.md)$/.test(slash(path)))
  const direct = new Set<string>()
  for (const { path } of changed) {
    const file = slash(path)
    const owner = owners.find((node) => node.directory === "." || file.startsWith(node.directory + "/"))
    if (owner) direct.add(owner.path)
  }
  const affected = new Set(global ? nodes.map((node) => node.path) : direct)
  const pending = [...affected]
  while (pending.length) {
    const path = pending.pop()!
    const name = byPath.get(path)?.name
    if (!name) continue
    for (const dependent of dependents.get(name) ?? []) {
      if (!affected.has(dependent)) {
        affected.add(dependent)
        pending.push(dependent)
      }
    }
  }
  return {
    direct: [...direct].sort(), affected: [...affected].sort().slice(0, 40),
    additionalAffected: Math.max(0, affected.size - 40), globalConfigurationChanged: global,
    complete: complete && unique.size === named.length,
    basis: "Declared workspace dependency names and root build inputs; dynamic imports, external dependencies and symbol-level impact require further inspection.",
  }
}
