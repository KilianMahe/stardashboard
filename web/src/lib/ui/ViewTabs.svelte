<script lang="ts">
  import { VIEWS, type ViewChoice } from '../views.svelte'

  /**
   * The view bar: AUTO, the four views and full screen. Keys: 1 to 4 pick a view, 0 or A turns
   * AUTO back on, F toggles full screen.
   */
  let { views }: { views: ViewChoice } = $props()

  let fullscreen = $state(typeof document !== 'undefined' && document.fullscreenElement !== null)

  function toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch(() => {})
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
<svelte:document onfullscreenchange={() => (fullscreen = document.fullscreenElement !== null)} />

<nav class="tabs" aria-label="Vues">
  <button
    type="button"
    class="auto"
    aria-pressed={views.auto}
    title="La vue suit le jeu (touche A)"
    onclick={() => views.setAuto(!views.auto)}>AUTO</button
  >
  {#each VIEWS as view, i (view.id)}
    <button
      type="button"
      class="tab"
      aria-current={views.current === view.id ? 'page' : undefined}
      title="{view.label} (touche {i + 1})"
      onclick={() => views.pick(view.id)}
    >
      {view.label}
      {#if views.detected === view.id && !views.auto}<span class="dot" title="Vue détectée"></span>{/if}
    </button>
  {/each}
  <button type="button" class="full" aria-pressed={fullscreen} title="Plein écran (touche F)" onclick={toggleFullscreen}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      {#if fullscreen}
        <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
      {:else}
        <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
      {/if}
    </svg>
    <span class="sr">Plein écran</span>
  </button>
</nav>

<style>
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
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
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
    color: var(--sd-ok);
  }

  .tab[aria-current='page'] {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
    box-shadow: inset 0 -2px 0 var(--sd-accent);
  }

  .full {
    margin-left: auto;
    padding: 0 10px;
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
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
