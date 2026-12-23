// Short messages over the page (ticket 511): saved, deleted with « Annuler », copied, imported…
// One place for the whole app, over the content, so that nothing below moves. They go away by
// themselves; an error, or a message that offers an action, stays longer, and an error stays until
// it is closed.

export type ToastTone = 'ok' | 'info' | 'error'

export interface Toast {
  id: number
  text: string
  tone: ToastTone
  /** A button in the message, as « Annuler » after a deletion. */
  action?: { label: string; run: () => void }
}

/** How long a message stays: a plain one, one with an action; errors stay until closed. */
export const TOAST_MS = { plain: 4000, action: 10000 } as const
const MAX = 3

let next = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export const toasts = $state<{ list: Toast[] }>({ list: [] })

/** Shows a message; returns its id (to close it early). The same text replaces itself. */
export function toast(text: string, options: { tone?: ToastTone; action?: Toast['action'] } = {}): number {
  const tone = options.tone ?? 'ok'
  for (const old of toasts.list.filter((t) => t.text === text)) dismiss(old.id)
  const item: Toast = { id: next++, text, tone, action: options.action }
  toasts.list = [...toasts.list, item].slice(-MAX)
  if (tone !== 'error') timers.set(item.id, setTimeout(() => dismiss(item.id), options.action ? TOAST_MS.action : TOAST_MS.plain))
  return item.id
}

export function dismiss(id: number): void {
  clearTimeout(timers.get(id))
  timers.delete(id)
  toasts.list = toasts.list.filter((t) => t.id !== id)
}

/** Closes every message (a new page, or the change the action undid is gone). */
export function dismissAll(): void {
  for (const t of toasts.list) dismiss(t.id)
}
