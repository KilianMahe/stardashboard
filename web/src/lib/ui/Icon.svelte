<script lang="ts">
  import { ICONS, type IconName } from './icons'

  /** An icon of the dashboard's set, in the current color. */
  let { name, size = 18, stroke = 1.75 }: { name: IconName; size?: number | string; stroke?: number } = $props()

  const Glyph = $derived(ICONS[name])
</script>

<Glyph {size} strokeWidth={stroke} aria-hidden="true" />
