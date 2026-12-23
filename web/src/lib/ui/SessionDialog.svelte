<script lang="ts">
  import type { Fields } from '../protocol'
  import type { SessionGroup } from '../session'
  import SessionPanel from '../widgets/SessionPanel.svelte'
  import { t } from '../i18n/index.svelte'
  import Panel from './Panel.svelte'
  import PlayHistory from './PlayHistory.svelte'

  /** The Session panel over any screen: opened from the top bar strip or the S key. */
  let { groups, fields, onclose }: { groups: SessionGroup[]; fields: Fields; onclose: () => void } = $props()
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />

<div class="veil" role="presentation" onclick={(event) => event.target === event.currentTarget && onclose()}>
  <div class="dialog" role="dialog" aria-modal="true" aria-label={t('ui.session')}>
    <Panel title={t('ui.session')} icon="globe">
      <div class="body">
        <SessionPanel {groups} {fields} />
        <PlayHistory />
      </div>
    </Panel>
    <button type="button" class="close" onclick={onclose} aria-label={t('ui.close')}>×</button>
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    padding: 24px;
    background: rgb(5 11 22 / 70%);
  }

  .dialog {
    position: relative;
    display: flex;
    width: min(980px, 100%);
    max-height: 100%;
  }

  .dialog > :global(*:first-child) {
    flex: 1;
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
    overflow: auto;
  }

  .close {
    position: absolute;
    top: 6px;
    right: 8px;
    width: 30px;
    height: 30px;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
    background: var(--sd-control);
    color: var(--sd-fg);
    font-size: 18px;
    cursor: pointer;
  }
</style>
