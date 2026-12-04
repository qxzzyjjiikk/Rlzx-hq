export type EditorSurface = {
  dispose(): void
  focus(): void
  undo(): void
  redo(): void
  find(): void
}

export type SurfaceInput = {
  root: HTMLElement
  path: string
  content: string
  label: string
  change(content: string): void
  save(): void
}
