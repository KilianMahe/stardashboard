<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Connection, Context } from '../banner'
  import type { SessionItem } from '../session'
  import type { Page } from '../route.svelte'
  import { intlTag, t } from '../i18n/index.svelte'
  import NavMenu from './NavMenu.svelte'
  import SettingsMenu from './SettingsMenu.svelte'
  import ServerStrip from './ServerStrip.svelte'
  import { leaveGuard } from '../leave.svelte'

  /** The global banner: logo, player context, demo badge, connection badge and clock. */
  interface Props {
    connection: Connection
    context: Context
    demo: boolean
    /** Server values of the strip; `null`: no strip (bridge offline). */
    strip?: SessionItem[] | null
    onsession?: () => void
    /** The strip's pencil (on the PC of the bridge): chooses what the strip and the panel show. */
    onsessionedit?: () => void
    /** The page shown, marked in the menu. */
    page?: Page
  }

  let { connection, context, demo, strip = null, onsession = () => {}, onsessionedit, page = 'home' }: Props = $props()

  const clockFormat = $derived(new Intl.DateTimeFormat(intlTag(), { hour: '2-digit', minute: '2-digit' }))
  let now = $state(new Date())
  const timer = setInterval(() => (now = new Date()), 1000)
  onDestroy(() => clearInterval(timer))

  // The logo leads back to the dashboard (its last screen); unsaved changes are asked about first.
  let asking = $state(false)
  function home(event: MouseEvent) {
    if (!leaveGuard.dirty) return
    event.preventDefault()
    asking = true
  }
  function leave() {
    asking = false
    leaveGuard.dirty = false
    location.hash = '#/'
  }

  const where = $derived([context.place, context.role].filter(Boolean).join(' · '))
</script>

<nav class="topbar" aria-label={t('ui.topbar.label')}>
  <a class="logo" href="#/" aria-label={t('ui.topbar.home')} title={t('ui.topbar.home')} data-testid="home-link" onclick={home}>
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
      <path d="M12 2l8 5v10l-8 5-8-5V7z" />
      <path d="M12 7l4 2.5v5L12 17l-4-2.5v-5z" />
    </svg>
    <span aria-hidden="true">STAR<span class="accent">DASH</span></span>
  </a>
  {#if asking}
    <div class="leave" role="alertdialog" aria-modal="false" aria-labelledby="leave-title" data-testid="leave-confirm">
      <strong id="leave-title">{t('ui.leave.title')}</strong>
      <p>{t('ui.leave.text')}</p>
      <div class="buttons">
        <!-- svelte-ignore a11y_autofocus -->
        <button type="button" autofocus onclick={() => (asking = false)}>{t('ui.leave.stay')}</button>
        <button type="button" class="danger" onclick={leave}>{t('ui.leave.go')}</button>
      </div>
    </div>
  {/if}

  <div class="context" data-testid="context">
    {#if where}<span class="where">{where}</span>{/if}
    {#if context.location}<span class="location">{context.location}</span>{/if}
  </div>

  {#if strip}<ServerStrip items={strip} onopen={onsession} onedit={onsessionedit} />{/if}

  {#if demo}<span class="badge demo" title={t('ui.topbar.demoTitle')}>{t('ui.topbar.demo')}</span>{/if}

  <div
    class="badge connection"
    data-state={connection.state}
    data-tone={connection.tone}
    title={connection.detail}
    role="status"
  >
    <span class="dot" aria-hidden="true"></span>
    {connection.label}
  </div>

  <time class="clock sd-num" datetime={now.toISOString()}>{clockFormat.format(now)}</time>

  <SettingsMenu />
  <NavMenu {page} />
</nav>

<style>
  .topbar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 60px;
    padding: 0 14px;
    border-bottom: 1px solid var(--sd-line);
    background: var(--sd-nav);
  }

  .logo {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin-right: 10px;
    padding: 0 6px;
    border-radius: 4px;
    color: var(--sd-accent);
    text-decoration: none;
  }

  .logo:hover > span {
    color: var(--sd-accent);
  }

  .logo:focus-visible {
    outline: 2px solid var(--sd-accent);
    outline-offset: 2px;
  }

  .leave {
    position: absolute;
    top: 62px;
    left: 14px;
    z-index: 50;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 340px;
    padding: 14px;
    border: 1px solid var(--sd-warn);
    border-radius: var(--sd-radius);
    background: var(--sd-nav);
    box-shadow: 0 8px 24px rgb(0 0 0 / 50%);
  }

  .leave p {
    margin: 0;
    color: var(--sd-dim);
  }

  .leave .buttons {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  .leave button {
    min-height: 40px;
    padding: 0 14px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-fg);
    font: inherit;
    cursor: pointer;
  }

  .leave button.danger {
    border-color: var(--sd-warn);
    color: var(--sd-warn);
  }

  .logo > span {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: var(--sd-fg);
  }

  .accent {
    color: var(--sd-accent);
  }

  .context {
    flex: 1;
    display: flex;
    align-items: baseline;
    gap: 12px;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  .where {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.12em;
    color: var(--sd-label);
  }

  .location {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    color: var(--sd-dim);
  }

  .badge {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    padding: 0 12px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.1em;
    white-space: nowrap;
  }

  .demo {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
  }

  .connection {
    --tone: var(--sd-ok);

    color: var(--tone);
  }

  .connection[data-tone='warn'] {
    --tone: var(--sd-warn);
  }

  .connection[data-tone='danger'] {
    --tone: var(--sd-danger);
  }

  .connection[data-tone='info'] {
    --tone: var(--sd-accent);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: var(--sd-lamp-radius, 50%);
    rotate: var(--sd-lamp-turn, 0deg);
    background: var(--tone);
    box-shadow: 0 0 calc(8px * var(--sd-glow, 1)) var(--tone);
  }

  .connection[data-state='live'] .dot {
    animation: sd-pulse 2s infinite;
  }

  .clock {
    padding: 0 8px;
    font-size: 26px;
    letter-spacing: 0.04em;
  }
</style>
