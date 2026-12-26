<script lang="ts">
  import { stateName } from '../catalog'
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'
  import { toneColor } from './tone'

  /**
   * Biometrics: a body silhouette (drawn for this project) tinted by health, with a heart that
   * beats at the player's pulse, and what the other tiles do not show: posture, air, intoxication.
 * (Health, pulse and temperature have their own tiles: shown once.)
   */
  let { fields }: { fields: Fields } = $props()

  const health = $derived(reading(fields, 'health'))
  const pulse = $derived(reading(fields, 'heart_rate'))
  const tint = $derived(health.present ? toneColor(health.severity, 'var(--sd-ok)') : 'var(--sd-muted)')
  const beat = $derived(pulse.value && pulse.value > 20 ? 60 / pulse.value : 0)

  const POSTURES = new Set(['ON_FOOT', 'EVA', 'SEATED'])
  const postureName = $derived(stateName(fields.locomotion?.value) ?? '')
  const posture = $derived(POSTURES.has(postureName) ? t(`widgets.bio.posture.${postureName}` as Key) : '—')

  const intox = $derived(reading(fields, 'intoxication', { high: { warning: 1, danger: 3 } }))
  const air = $derived(fields.breathable === undefined ? '—' : fields.breathable.value === true ? t('widgets.bio.breathable') : t('widgets.bio.unbreathable'))
  const rows = $derived([{ label: t('widgets.bio.intox'), r: intox }])
</script>

<div class="bio" style:--tint={tint}>
  <svg class="body" viewBox="0 0 100 200" role="img" aria-label={t('widgets.bio.aria', { health: health.display })}>
    <defs>
      <pattern id="bio-scan" width="4" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 0.5h4" class="scan" />
      </pattern>
    </defs>
    <!-- One outline, drawn for the project: head, then body with the arms apart from the torso. -->
    <g class="shape">
      <ellipse cx="50" cy="18.5" rx="9.5" ry="11.5" />
      <path d="M50 32C51.7 32 54 31.3 55 32.5C56 33.7 55 37.5 56 39C57 40.5 59 40.8 61 41.5C63 42.3 65.9 42.6 68 43.5C70.1 44.4 72.3 45.3 73.5 47C74.8 48.8 75 50.2 75.5 54C76 57.8 76.4 64.7 76.8 70C77.2 75.3 77.5 80.3 78 86C78.5 91.7 79.1 98.8 79.6 104C80.1 109.2 80.6 113.7 81 117C81.4 120.3 82.3 122 82 124C81.8 126 80.5 128.7 79.5 129C78.5 129.3 76.9 127.8 76.2 126C75.5 124.2 75.6 122 75.2 118C74.8 114 74.1 107 73.6 102C73.1 97 72.6 93.3 72 88C71.4 82.7 70.8 74.5 70.2 70C69.6 65.5 69.1 61 68.6 61C68.1 61 67.8 66.2 67.2 70C66.6 73.8 65.6 80 65.2 84C64.8 88 64.4 90.7 64.6 94C64.8 97.3 66.1 100.7 66.6 104C67.1 107.3 67.6 109.3 67.6 114C67.6 118.7 67.1 126.3 66.6 132C66.1 137.7 65 143 64.8 148C64.6 153 65.4 157 65.2 162C65 167 63.9 173.7 63.4 178C62.9 182.3 62.1 185.5 62.2 188C62.3 190.5 64.4 191.7 64.2 193C64 194.3 62.5 195.6 61 196C59.5 196.4 56.5 196.8 55.4 195.6C54.3 194.4 54.5 192.3 54.4 189C54.3 185.7 54.6 180.5 54.6 176C54.6 171.5 54.5 166.7 54.4 162C54.3 157.3 54.2 153 54 148C53.8 143 53.4 136.5 53 132C52.6 127.5 52.1 123.3 51.6 121C51.1 118.7 50.5 118 50 118C49.5 118 48.9 118.7 48.4 121C47.9 123.3 47.4 127.5 47 132C46.6 136.5 46.2 143 46 148C45.8 153 45.7 157.3 45.6 162C45.5 166.7 45.4 171.5 45.4 176C45.4 180.5 45.7 185.7 45.6 189C45.5 192.3 45.7 194.4 44.6 195.6C43.5 196.8 40.5 196.4 39 196C37.5 195.6 36 194.3 35.8 193C35.6 191.7 37.7 190.5 37.8 188C37.9 185.5 37.1 182.3 36.6 178C36.1 173.7 35 167 34.8 162C34.6 157 35.4 153 35.2 148C35 143 33.9 137.7 33.4 132C32.9 126.3 32.4 118.7 32.4 114C32.4 109.3 32.9 107.3 33.4 104C33.9 100.7 35.2 97.3 35.4 94C35.6 90.7 35.2 88 34.8 84C34.4 80 33.4 73.8 32.8 70C32.2 66.2 31.9 61 31.4 61C30.9 61 30.4 65.5 29.8 70C29.2 74.5 28.6 82.7 28 88C27.4 93.3 26.9 97 26.4 102C25.9 107 25.2 114 24.8 118C24.4 122 24.5 124.2 23.8 126C23.1 127.8 21.5 129.3 20.5 129C19.5 128.7 18.3 126 18 124C17.8 122 18.6 120.3 19 117C19.4 113.7 19.9 109.2 20.4 104C20.9 98.8 21.5 91.7 22 86C22.5 80.3 22.8 75.3 23.2 70C23.6 64.7 23.9 57.8 24.5 54C25.1 50.2 25.3 48.8 26.5 47C27.8 45.3 29.9 44.4 32 43.5C34.1 42.6 37 42.3 39 41.5C41 40.8 43 40.5 44 39C45 37.5 44 33.7 45 32.5C46 31.3 48.3 32 50 32Z" />
    </g>
    <g class="detail" aria-hidden="true">
      <path d="M50 44v70M41 60q9 4 18 0M42 96q8 3 16 0" />
      <ellipse cx="50" cy="18.5" rx="9.5" ry="11.5" style="fill: url(#bio-scan); stroke: none" />
      <path d="M50 32C51.7 32 54 31.3 55 32.5C56 33.7 55 37.5 56 39C57 40.5 59 40.8 61 41.5C63 42.3 65.9 42.6 68 43.5C70.1 44.4 72.3 45.3 73.5 47C74.8 48.8 75 50.2 75.5 54C76 57.8 76.4 64.7 76.8 70C77.2 75.3 77.5 80.3 78 86C78.5 91.7 79.1 98.8 79.6 104C80.1 109.2 80.6 113.7 81 117C81.4 120.3 82.3 122 82 124C81.8 126 80.5 128.7 79.5 129C78.5 129.3 76.9 127.8 76.2 126C75.5 124.2 75.6 122 75.2 118C74.8 114 74.1 107 73.6 102C73.1 97 72.6 93.3 72 88C71.4 82.7 70.8 74.5 70.2 70C69.6 65.5 69.1 61 68.6 61C68.1 61 67.8 66.2 67.2 70C66.6 73.8 65.6 80 65.2 84C64.8 88 64.4 90.7 64.6 94C64.8 97.3 66.1 100.7 66.6 104C67.1 107.3 67.6 109.3 67.6 114C67.6 118.7 67.1 126.3 66.6 132C66.1 137.7 65 143 64.8 148C64.6 153 65.4 157 65.2 162C65 167 63.9 173.7 63.4 178C62.9 182.3 62.1 185.5 62.2 188C62.3 190.5 64.4 191.7 64.2 193C64 194.3 62.5 195.6 61 196C59.5 196.4 56.5 196.8 55.4 195.6C54.3 194.4 54.5 192.3 54.4 189C54.3 185.7 54.6 180.5 54.6 176C54.6 171.5 54.5 166.7 54.4 162C54.3 157.3 54.2 153 54 148C53.8 143 53.4 136.5 53 132C52.6 127.5 52.1 123.3 51.6 121C51.1 118.7 50.5 118 50 118C49.5 118 48.9 118.7 48.4 121C47.9 123.3 47.4 127.5 47 132C46.6 136.5 46.2 143 46 148C45.8 153 45.7 157.3 45.6 162C45.5 166.7 45.4 171.5 45.4 176C45.4 180.5 45.7 185.7 45.6 189C45.5 192.3 45.7 194.4 44.6 195.6C43.5 196.8 40.5 196.4 39 196C37.5 195.6 36 194.3 35.8 193C35.6 191.7 37.7 190.5 37.8 188C37.9 185.5 37.1 182.3 36.6 178C36.1 173.7 35 167 34.8 162C34.6 157 35.4 153 35.2 148C35 143 33.9 137.7 33.4 132C32.9 126.3 32.4 118.7 32.4 114C32.4 109.3 32.9 107.3 33.4 104C33.9 100.7 35.2 97.3 35.4 94C35.6 90.7 35.2 88 34.8 84C34.4 80 33.4 73.8 32.8 70C32.2 66.2 31.9 61 31.4 61C30.9 61 30.4 65.5 29.8 70C29.2 74.5 28.6 82.7 28 88C27.4 93.3 26.9 97 26.4 102C25.9 107 25.2 114 24.8 118C24.4 122 24.5 124.2 23.8 126C23.1 127.8 21.5 129.3 20.5 129C19.5 128.7 18.3 126 18 124C17.8 122 18.6 120.3 19 117C19.4 113.7 19.9 109.2 20.4 104C20.9 98.8 21.5 91.7 22 86C22.5 80.3 22.8 75.3 23.2 70C23.6 64.7 23.9 57.8 24.5 54C25.1 50.2 25.3 48.8 26.5 47C27.8 45.3 29.9 44.4 32 43.5C34.1 42.6 37 42.3 39 41.5C41 40.8 43 40.5 44 39C45 37.5 44 33.7 45 32.5C46 31.3 48.3 32 50 32Z" style="fill: url(#bio-scan); stroke: none" />
    </g>
    <circle class="heart" cx="55.5" cy="57" r="3" style:animation-duration={beat ? `${beat}s` : undefined} data-beating={beat > 0} />
  </svg>
  <dl>
    {#each rows as row (row.label)}
      <div data-severity={row.r.severity}>
        <dt>{row.label}</dt>
        <dd><span class="sd-num">{row.r.display}</span>{#if row.r.unit && row.r.value !== null}<small>{row.r.unit}</small>{/if}</dd>
      </div>
    {/each}
    <div>
      <dt>{t('widgets.bio.posture')}</dt>
      <dd>{posture}</dd>
    </div>
    <div data-severity={fields.breathable?.value === false ? 'warning' : 'normal'}>
      <dt>{t('widgets.bio.air')}</dt>
      <dd>{air}</dd>
    </div>
  </dl>
</div>

<style>
  .bio {
    container-type: size;
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    align-items: center;
    gap: 10px;
    min-height: 0;
  }

  .body {
    width: 100%;
    height: 100%;
    max-height: 100cqh;
  }

  .shape {
    fill: color-mix(in srgb, var(--tint) 10%, transparent);
    stroke: var(--tint);
    stroke-width: calc(0.8 * var(--sd-stroke, 1));
    stroke-linejoin: round;
    filter: drop-shadow(0 0 3px color-mix(in srgb, var(--tint) 45%, transparent));
  }

  .detail {
    fill: none;
    stroke: color-mix(in srgb, var(--tint) 35%, transparent);
    stroke-width: calc(0.5 * var(--sd-stroke, 1));
  }

  .scan {
    stroke: color-mix(in srgb, var(--tint) 18%, transparent);
    stroke-width: calc(0.6 * var(--sd-stroke, 1));
    stroke-dasharray: var(--sd-dash, none);
  }

  .heart {
    fill: var(--sd-danger);
  }

  .heart[data-beating='true'] {
    animation: beat 1s infinite;
    transform-origin: 55.5px 57px;
  }

  @keyframes beat {
    0%,
    60%,
    100% {
      transform: scale(1);
    }

    20% {
      transform: scale(1.5);
    }
  }

  dl {
    display: flex;
    flex-direction: column;
    gap: clamp(4px, 3cqh, 12px);
    margin: 0;
  }

  dl > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    border-bottom: 1px solid var(--sd-line);
  }

  dt {
    font-size: calc(11px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-transform: uppercase;
  }

  dd {
    margin: 0;
    font-size: clamp(14px, 7cqh, 22px);
  }

  small {
    margin-left: 3px;
    font-size: 0.6em;
    color: var(--sd-dim);
  }

  [data-severity='warning'] dd {
    color: var(--sd-warn);
  }

  [data-severity='danger'] dd,
  [data-severity='critical'] dd {
    color: var(--sd-danger);
  }

  @media (prefers-reduced-motion: reduce) {
    .heart[data-beating='true'] {
      animation: none;
    }
  }
</style>
