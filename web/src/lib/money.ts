// Amounts in aUEC, the game's money: the only place that formats them.

import { formatNumber } from './i18n/index.svelte'

/** The money's unit, with the non-breaking space that keeps it next to its number. */
export const AUEC = 'aUEC'
export const AUEC_UNIT = `\u00A0${AUEC}`

/**
 * An amount's number, grouped by thousands in the format of the language, also from 4 digits
 * (Spanish and Portuguese leave them ungrouped by default). The group separators of every language
 * are a non-breaking space or a sign, so the amount never breaks across lines.
 */
export function formatAuecNumber(value: number): string {
  return formatNumber(Math.round(value), { useGrouping: 'always', maximumFractionDigits: 0 })
}

/** An amount with its unit, e.g. « 1 234 567 aUEC » in French. */
export function formatAuec(value: number): string {
  return formatAuecNumber(value) + AUEC_UNIT
}
