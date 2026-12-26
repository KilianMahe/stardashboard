<script lang="ts">
  import MenuIcon from '@lucide/svelte/icons/menu'
  import { t, type Key } from '../i18n/index.svelte'
  import type { Page } from '../route.svelte'

  /** The pages of the dashboard, in a menu that opens from the top bar. */
  let { page }: { page: Page } = $props()

  const PAGES: { page: Page; href: string; label: Key }[] = [
    { page: 'home', href: '#/', label: 'nav.dashboard' },
    { page: 'editor', href: '#/editor', label: 'nav.editor' },
    { page: 'stats', href: '#/stats', label: 'nav.stats' },
    { page: 'settings', href: '#/settings', label: 'nav.settings' },
    { page: 'debug', href: '#/debug', label: 'nav.fields' },
    { page: 'widgets', href: '#/dev/widgets', label: 'nav.widgets' },
  ]

  let open = $state(false)
  let root: HTMLElement | undefined = $state()

  function close(): void {
    open = false
  }

  function onkey(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') close()
  }

  function onpointer(event: PointerEvent): void {
    if (open && root && event.target instanceof Node && !root.contains(event.target)) close()
  }
</script>

<svelte:window onkeydown={onkey} onpointerdown={onpointer} />

<div class="nav" bind:this={root}>
  <button
    type="button"
    class="toggle"
    aria-label={t('nav.menu')}
    aria-haspopup="menu"
    aria-expanded={open}
    title={t('nav.menu')}
    onclick={() => (open = !open)}
  >
    <MenuIcon size={22} />
  </button>
  {#if open}
    <ul class="menu" role="menu" aria-label={t('nav.pages')}>
      {#each PAGES as item (item.page)}
        <li role="none">
          <a
            role="menuitem"
            href={item.href}
            aria-current={item.page === page || (item.page === 'editor' && page === 'overlayEditor') ? 'page' : undefined}
            onclick={close}
          >
            <span class="label">{t(item.label)}</span>
            <span class="hint">{t(`${item.label}.hint` as Key)}</span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .nav {
    position: relative;
  }

  .toggle {
    display: grid;
    place-items: center;
    width: 42px;
    height: 38px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    cursor: pointer;
  }

  .toggle[aria-expanded='true'] {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
  }

  .menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 260px;
    margin: 0;
    padding: 6px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: linear-gradient(var(--sd-panel-top), var(--sd-panel-bottom));
    box-shadow: 0 8px 24px rgb(0 0 0 / 50%);
    list-style: none;
  }

  a {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    border-left: 2px solid transparent;
    border-radius: 3px;
    color: var(--sd-fg);
    text-decoration: none;
  }

  a:hover,
  a:focus-visible {
    background: var(--sd-control);
  }

  a[aria-current='page'] {
    border-left-color: var(--sd-accent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-accent));
    background-image: var(--sd-active-texture, none);
    box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
  }

  .label {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .hint {
    font-size: 12px;
    color: var(--sd-dim);
  }
</style>
