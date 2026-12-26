<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import QrCode from './QrCode.svelte'

  /** Where a tablet reaches the dashboard, with a copy button and a QR code to scan. */
  let { addresses }: { addresses: string[] } = $props()

  let copied = $state(false)
  /** The clipboard is only offered on this PC (a secure context). */
  const canCopy = typeof navigator !== 'undefined' && navigator.clipboard !== undefined

  async function copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url)
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      copied = false
    }
  }
</script>

{#if addresses.length > 0}
  <div class="tablet" data-testid="tablet-address">
    <QrCode text={addresses[0]} label={t('ui.tablet.qr', { url: addresses[0] })} />
    <div class="text">
      <span class="caption">{t('ui.tablet.open')}</span>
      {#each addresses as url (url)}
        <span class="url sd-num">{url}</span>
      {/each}
      {#if canCopy}
        <button type="button" onclick={() => copy(addresses[0])}>{copied ? t('ui.tablet.copied') : t('ui.tablet.copy')}</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .tablet {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .caption {
    font-size: 12px;
    color: var(--sd-dim);
  }

  .url {
    font-size: 13px;
    color: var(--sd-accent);
    overflow-wrap: anywhere;
  }

  button {
    align-self: flex-start;
    padding: 4px 10px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    font-size: 12px;
    cursor: pointer;
  }
</style>
