<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'
  import { toneColor } from './tone'

  /** Shield level per face around a plain ship outline, with the overall level in the middle. */
  let { fields, size = 180 }: { fields: Fields; size?: number } = $props()

  const LIMITS = { low: { warning: 50, danger: 25, critical: 10 } }
  const faces = $derived({
    front: reading(fields, 'shield_front', LIMITS),
    back: reading(fields, 'shield_back', LIMITS),
    left: reading(fields, 'shield_left', LIMITS),
    right: reading(fields, 'shield_right', LIMITS),
  })
  const total = $derived(reading(fields, 'shields', LIMITS))
  /** Arc of a face: opacity follows the level, color the severity. */
  const arc = (r: ReturnType<typeof reading>) => ({
    stroke: r.present ? toneColor(r.severity) : 'var(--sd-track)',
    opacity: r.ratio === null ? 0.35 : 0.3 + 0.7 * r.ratio,
  })
  const PATHS = {
    front: 'M 32 28 A 40 40 0 0 1 88 28',
    right: 'M 92 32 A 40 40 0 0 1 92 88',
    back: 'M 88 92 A 40 40 0 0 1 32 92',
    left: 'M 28 88 A 40 40 0 0 1 28 32',
  } as const
  const arcs = $derived(
    (Object.keys(PATHS) as (keyof typeof PATHS)[]).map((face) => ({ face, d: PATHS[face], ...arc(faces[face]) })),
  )
</script>

<figure class="shields" role="img" aria-label={t('widgets.shields.aria', { value: total.display })}>
  <svg viewBox="-6 -6 132 132" style:max-width="{size}px" style:max-height="{size}px">
    <!-- Plain arrow outline: no game artwork. -->
    <path class="ship" d="M60 30 L70 52 L60 47 L50 52 Z" />
    {#each arcs as a (a.face)}
      <path class="face" d={a.d} stroke={a.stroke} stroke-opacity={a.opacity} data-face={a.face} />
    {/each}
    <text x="60" y="76" text-anchor="middle" class="sd-num total" fill={toneColor(total.severity, 'var(--sd-fg)')}>{total.display}{total.value !== null ? ' %' : ''}</text>
  </svg>
  <div class="values">
    <span>{t('widgets.shields.front')} <b class="sd-num">{faces.front.display}</b></span>
    <span>{t('widgets.shields.back')} <b class="sd-num">{faces.back.display}</b></span>
    <span>{t('widgets.shields.left')} <b class="sd-num">{faces.left.display}</b></span>
    <span>{t('widgets.shields.right')} <b class="sd-num">{faces.right.display}</b></span>
  </div>
</figure>

<style>
  .shields {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-height: 0;
    margin: 0;
  }

  /* The ring takes the height its cell leaves, up to `size`. */
  svg {
    flex: 1;
    width: 100%;
    min-height: 0;
  }

  .ship {
    fill: var(--sd-control-active);
    stroke: var(--sd-dim);
    stroke-width: calc(1.2 * var(--sd-stroke, 1));
  }

  .face {
    fill: none;
    stroke-width: calc(7 * var(--sd-stroke, 1));
    stroke-dasharray: var(--sd-dash, none);
    stroke-linecap: var(--sd-ring-cap, round);
    transition: stroke-opacity 0.2s linear;
  }

  .total {
    font-size: calc(14px * var(--sd-font-scale, 1));
  }

  .values {
    display: flex;
    gap: 12px;
    font-size: calc(12px * var(--sd-font-scale, 1));
    color: var(--sd-dim);
    letter-spacing: calc(0.08em * var(--sd-tracking, 1));
  }

  b {
    color: var(--sd-fg);
    font-size: calc(14px * var(--sd-font-scale, 1));
  }
</style>
