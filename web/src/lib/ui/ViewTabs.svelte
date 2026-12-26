<script lang="ts">
  import { onDestroy } from 'svelte'
  import { t, type Key } from '../i18n/index.svelte'
  import { type AwakeReport, KeepAwake } from '../keepAwake.svelte'
  import { VIEWS, type ViewChoice } from '../views.svelte'

  /**
   * The view bar: AUTO, the four views and full screen. Keys: 1 to 4 pick a view, 0 or A turns
   * AUTO back on, F toggles full screen.
   */
  let { views, onawake = () => {} }: { views: ViewChoice; onawake?: AwakeReport } = $props()

  let fullscreen = $state(typeof document !== 'undefined' && document.fullscreenElement !== null)
  /** In full screen, the screen stays on (a tablet would sleep otherwise). */
  const awake = new KeepAwake(undefined, (mode, detail) => onawake(mode, detail))
  onDestroy(() => awake.release())

  function onfullscreen(): void {
    fullscreen = document.fullscreenElement !== null
    // Normally already held by the click; full screen entered otherwise (browser menu) too.
    if (fullscreen) void awake.hold()
    else awake.release()
  }

  const AWAKE_TEXT: Record<'wake-lock' | 'video' | 'failed', Key> = {
    'wake-lock': 'ui.awake.wakeLock',
    video: 'ui.awake.video',
    failed: 'ui.awake.failed',
  }

  function toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen()
    else {
      // Inside the click: the video that keeps the screen on may only start here.
      void awake.hold()
      void document.documentElement.requestFullscreen?.().catch(() => awake.release())
    }
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return
    const index = Number.parseInt(event.key, 10)
    if (index >= 1 && index <= VIEWS.length) views.pick(VIEWS[index - 1].id)
    else if (event.key === '0' || event.key.toLowerCase() === 'a') views.setAuto(true)
    else if (event.key.toLowerCase() === 'f') toggleFullscreen()
    else return
    event.preventDefault()
  }
</script>

<svelte:window {onkeydown} />
<svelte:document onfullscreenchange={onfullscreen} onvisibilitychange={() => document.visibilityState === 'visible' && void awake.resume()} />

<nav class="tabs" aria-label={t('ui.tabs.label')}>
  <button
    type="button"
    class="auto"
    aria-pressed={views.auto}
    title={t('ui.tabs.autoTitle')}
    onclick={() => views.setAuto(!views.auto)}>AUTO</button
  >
  {#each VIEWS as view, i (view.id)}
    <button
      type="button"
      class="tab"
      aria-current={views.current === view.id ? 'page' : undefined}
      title={t('ui.tabs.viewTitle', { view: view.label, n: i + 1 })}
      onclick={() => views.pick(view.id)}
    >
      {view.label}
      {#if views.detected === view.id && !views.auto}<span class="dot" title={t('ui.tabs.detected')}></span>{/if}
    </button>
  {/each}
  {#if awake.mode !== 'off'}
    <span class="awake" data-mode={awake.mode} data-testid="keep-awake" title={t(AWAKE_TEXT[awake.mode])}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <span class="sr">{t(AWAKE_TEXT[awake.mode])}</span>
    </span>
  {/if}
  {#if awake.mode === 'failed' && fullscreen}
    <p class="blocked" role="alert">{t('ui.awake.blocked')}</p>
  {/if}
  <button type="button" class="full" aria-pressed={fullscreen} title={t('ui.tabs.fullscreenTitle')} onclick={toggleFullscreen}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      {#if fullscreen}
        <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
      {:else}
        <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
      {/if}
    </svg>
    <span class="sr">{t('ui.tabs.fullscreen')}</span>
  </button>
</nav>

<style>
  .awake {
    display: grid;
    place-items: center;
    margin-left: auto;
    width: 34px;
    height: 34px;
    color: var(--sd-ok);
  }

  .awake[data-mode='failed'] {
    color: var(--sd-warn);
  }

  .blocked {
    position: fixed;
    left: 50%;
    bottom: 16px;
    z-index: 20;
    max-width: 640px;
    margin: 0;
    padding: 10px 14px;
    transform: translateX(-50%);
    border: 1px solid var(--sd-warn);
    border-radius: var(--sd-radius-control);
    background: var(--sd-nav);
    color: var(--sd-warn);
    font-size: 14px;
  }

  .awake + .full {
    margin-left: 0;
  }

  .tabs {
    display: flex;
    gap: 6px;
    padding: 8px 14px 0;
  }

  button {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 14px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-dim);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    cursor: pointer;
  }

  button:hover {
    color: var(--sd-fg);
  }

  button:focus-visible {
    outline: 2px solid var(--sd-accent);
    outline-offset: 1px;
  }

  .auto[aria-pressed='true'] {
    border-color: var(--sd-ok);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-ok));
    background-image: var(--sd-active-texture, none);
    box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
  }

  .tab[aria-current='page'] {
    border-color: var(--sd-accent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-accent));
    box-shadow:
      inset 0 calc(-1 * var(--sd-active-bar, 2px)) 0 var(--sd-accent),
      inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
    background-image: var(--sd-active-texture, none);
  }

  .full {
    margin-left: auto;
    padding: 0 10px;
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: var(--sd-lamp-radius, 50%);
    rotate: var(--sd-lamp-turn, 0deg);
    background: var(--sd-ok);
  }

  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
