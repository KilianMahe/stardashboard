<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Connection, Context } from '../banner'
  import type { SessionItem } from '../session'
  import type { Page } from '../route.svelte'
  import { intlTag, t } from '../i18n/index.svelte'
  import NavMenu from './NavMenu.svelte'
  import SettingsMenu from './SettingsMenu.svelte'
  import ServerStrip from './ServerStrip.svelte'

  /** The global banner: logo, player context, demo badge, connection badge and clock. */
  interface Props {
    connection: Connection
    context: Context
    demo: boolean
    /** Server values of the strip; none on the pages without a game screen. */
    strip?: SessionItem[]
    onsession?: () => void
    /** The page shown, marked in the menu. */
    page?: Page
  }

  let { connection, context, demo, strip = [], onsession = () => {}, page = 'home' }: Props = $props()

  const clockFormat = $derived(new Intl.DateTimeFormat(intlTag(), { hour: '2-digit', minute: '2-digit' }))
  let now = $state(new Date())
  const timer = setInterval(() => (now = new Date()), 1000)
  onDestroy(() => clearInterval(timer))

  const where = $derived([context.place, context.role].filter(Boolean).join(' · '))
</script>

<nav class="topbar" aria-label={t('ui.topbar.label')}>
  <div class="logo">
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
      <path d="M12 2l8 5v10l-8 5-8-5V7z" />
      <path d="M12 7l4 2.5v5L12 17l-4-2.5v-5z" />
    </svg>
    <span>STAR<span class="accent">DASH</span></span>
  </div>

  <div class="context" data-testid="context">
    {#if where}<span class="where">{where}</span>{/if}
    {#if context.location}<span class="location">{context.location}</span>{/if}
  </div>

  {#if strip.length > 0}<ServerStrip items={strip} onopen={onsession} />{/if}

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
    margin-right: 10px;
    color: var(--sd-accent);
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
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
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
    border-radius: 50%;
    background: var(--tone);
    box-shadow: 0 0 8px var(--tone);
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
