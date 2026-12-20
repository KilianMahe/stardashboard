// Severity to theme color.

import type { Severity } from '../catalog'

/** CSS color of a severity, from the theme variables. */
export function toneColor(severity: Severity, normal = 'var(--sd-accent)'): string {
  switch (severity) {
    case 'warning':
      return 'var(--sd-warn)'
    case 'danger':
      return 'var(--sd-danger)'
    case 'critical':
      return 'var(--sd-critical)'
    case 'normal':
      return normal
  }
}
