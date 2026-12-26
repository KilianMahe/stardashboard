<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { sendPassphrase } from '../passphrase'

  /**
   * Asks for the game's telemetry passphrase when the bridge found none or the game refused it.
   * The passphrase goes to the local bridge only, which restarts to use it; it is never kept by
   * the page.
   */
  let { refused }: { refused: boolean } = $props()

  let value = $state('')
  let busy = $state(false)
  let error = $state<string | null>(null)
  let sent = $state(false)
  let remember = $state(true)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    error = null
    const result = await sendPassphrase(value, remember)
    busy = false
    if (result.ok) {
      value = ''
      sent = true
    } else {
      error = result.error
    }
  }
</script>

<form class="prompt" onsubmit={submit} data-testid="passphrase">
  <h2>{refused ? t('ui.passphrase.refusedTitle') : t('ui.passphrase.missingTitle')}</h2>
  {#if sent}
    <p role="status">{t('settings.passphrase.sent')}</p>
  {:else}
    <p>
      {t('ui.passphrase.where')} <strong>Options › Comms, FOIP, VR &amp; Head Tracking</strong>{t('ui.passphrase.how')}
    </p>
    <div class="row">
      <input
        type="password"
        autocomplete="off"
        spellcheck="false"
        maxlength="256"
        placeholder={t('settings.passphrase.label')}
        aria-label={t('settings.passphrase.legend')}
        bind:value
        disabled={busy}
      />
      <button type="submit" disabled={busy || value.trim() === ''}>{t('settings.passphrase.use')}</button>
    </div>
    <label class="remember"><input type="checkbox" bind:checked={remember} disabled={busy} /> {t('settings.passphrase.remember')}</label>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  {/if}
</form>

<style>
  .prompt {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 11;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(560px, 90%);
    padding: 18px 22px;
    border: 1px solid var(--sd-danger);
    border-radius: var(--sd-radius-control);
    background: var(--sd-control);
    color: var(--sd-fg);
    transform: translate(-50%, -50%);
  }

  h2 {
    margin: 0;
    font-size: 18px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--sd-danger);
  }

  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--sd-label);
  }

  .row {
    display: flex;
    gap: 8px;
  }

  .remember {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 13px;
    color: var(--sd-label);
  }

  .remember input {
    flex: none;
  }

  input {
    flex: 1;
    min-width: 0;
    padding: 6px 10px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-bg);
    color: var(--sd-fg);
    font: inherit;
  }

  button {
    padding: 6px 16px;
    border: 1px solid var(--sd-accent);
    border-radius: 4px;
    background: transparent;
    color: var(--sd-accent);
    font: inherit;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .error {
    color: var(--sd-danger);
  }
</style>
