<script lang="ts">
  import { onMount } from 'svelte'
  import { intlTag, t } from '../i18n/index.svelte'
  import { loadPlayTime, playDuration, type PlayTime } from '../playtime'
  import Icon from './Icon.svelte'

  /** The sessions played (one per launch of the game), newest first: date, time in game, shard. */
  let play = $state<PlayTime | null>(null)
  let error = $state<string | null>(null)

  async function refresh() {
    const answer = await loadPlayTime()
    if (answer.ok) {
      play = answer.value
      error = null
    } else error = answer.error
  }

  onMount(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), 30_000)
    return () => clearInterval(timer)
  })

  const SHOWN = 100
  const dateFormat = $derived(new Intl.DateTimeFormat(intlTag(), { dateStyle: 'medium', timeStyle: 'short' }))
</script>

<section class="history" data-testid="play-history">
  <h3><Icon name="hourglass" size={15} /> {t('playtime.history')}</h3>
  {#if error}
    <p class="hint">{error}</p>
  {:else if play}
    {#if !play.saved}<p class="hint">{t('playtime.notSaved')}</p>{/if}
    {#if play.setAside}<p class="hint warn">{t('playtime.setAside', { file: play.setAside })}</p>{/if}
    {#if play.sessions.length === 0}
      <p class="hint">{t('playtime.none')}</p>
    {:else}
      <table>
        <thead>
          <tr><th>{t('playtime.date')}</th><th>{t('playtime.duration')}</th><th>Shard</th></tr>
        </thead>
        <tbody>
          {#each play.sessions.slice(0, SHOWN) as session (session.startMs)}
            <tr class={{ current: session.current }}>
              <td>{dateFormat.format(new Date(session.startMs))}{session.current ? ` · ${t('playtime.current')}` : ''}{session.imported ? ` · ${t('playtime.imported')}` : ''}</td>
              <td class="sd-num">{playDuration(session.seconds)}</td>
              <td class="shard" title={session.shard ?? ''}>{session.shard ?? '—'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if play.sessions.length > SHOWN}<p class="hint">{t('playtime.more', { n: play.sessions.length - SHOWN })}</p>{/if}
    {/if}
  {/if}
</section>

<style>
  .history {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  h3 {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 12px;
    letter-spacing: 0.14em;
    color: var(--sd-accent);
    text-transform: uppercase;
  }

  .hint {
    margin: 0;
    font-size: 13px;
    color: var(--sd-dim);
  }

  .warn {
    color: var(--sd-warn);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 13px;
  }

  th {
    padding: 3px 6px 3px 0;
    font-size: 11px;
    font-weight: normal;
    letter-spacing: 0.08em;
    text-align: left;
    text-transform: uppercase;
    color: var(--sd-label);
  }

  td {
    padding: 3px 6px 3px 0;
    overflow: hidden;
    border-top: 1px solid var(--sd-line);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  tr.current td {
    color: var(--sd-accent);
  }
</style>
