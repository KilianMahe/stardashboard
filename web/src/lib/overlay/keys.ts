// The overlay's global shortcuts, as the bridge reads them (`Ctrl+Shift+F10`): captured from the
// keyboard in the editor, checked like the bridge does before they are sent.

export interface OverlayKeys {
  /** Shows or hides the overlay. */
  toggle: string
  /** Enters or leaves the overlay's edit mode. */
  edit: string
}

export const DEFAULT_KEYS: OverlayKeys = { toggle: 'Ctrl+Shift+F10', edit: 'Ctrl+Shift+F11' }

const NAMED: Record<string, string> = {
  Insert: 'Insert',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Pause: 'Pause',
  ScrollLock: 'ScrollLock',
}

/** The name of the key pressed, from its place on the keyboard (`code`), or `null` if the bridge cannot take it. */
export function keyName(code: string): string | null {
  const letter = /^Key([A-Z])$/.exec(code)
  if (letter) return letter[1]
  const digit = /^Digit([0-9])$/.exec(code)
  if (digit) return digit[1]
  const f = /^F([0-9]{1,2})$/.exec(code)
  if (f && Number(f[1]) >= 1 && Number(f[1]) <= 24) return `F${f[1]}`
  const num = /^Numpad([0-9])$/.exec(code)
  if (num) return `Num${num[1]}`
  return NAMED[code] ?? null
}

/** Keys that work without Ctrl, Alt, Shift or Win. */
function alone(key: string): boolean {
  const f = /^F([0-9]+)$/.exec(key)
  return (f !== null && Number(f[1]) >= 13) || key === 'Pause' || key === 'ScrollLock'
}

export type Capture = { combo: string } | { waiting: true } | { error: 'modifier' | 'key' }

/** What a key press gives while a shortcut is captured. */
export function capture(event: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>): Capture {
  if (/^(Control|Alt|Shift|Meta|OS)(Left|Right)?$/.test(event.code)) return { waiting: true }
  const key = keyName(event.code)
  if (key === null) return { error: 'key' }
  const modifiers = [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift', event.metaKey && 'Win'].filter(Boolean)
  if (modifiers.length === 0 && !alone(key)) return { error: 'modifier' }
  return { combo: [...modifiers, key].join('+') }
}

/** The same combination, whatever the case and spaces. */
export function sameCombo(a: string, b: string): boolean {
  const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase()
  return norm(a) === norm(b)
}
