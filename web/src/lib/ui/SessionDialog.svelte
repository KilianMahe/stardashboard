<script lang="ts">
  import type { Fields } from '../protocol'
  import type { SessionDisplay, SessionGroup } from '../session'
  import { saveSessionDisplay } from '../settings'
  import SessionPanel from '../widgets/SessionPanel.svelte'
  import { t } from '../i18n/index.svelte'
  import Panel from './Panel.svelte'
  import SessionDisplayEditor from './SessionDisplayEditor.svelte'
  import { toast } from './toast.svelte'

  /**
   * The Session panel over any screen: opened from the top bar strip or the S key. Its pencil (on the
   * PC of the bridge) chooses what the strip and the panel show.
   */
  interface Props {
    groups: SessionGroup[]
    fields: Fields
    display: SessionDisplay
    /** This browser may change the settings (the PC of the bridge). */
    canChange: boolean
    /** Opened by the strip's pencil: straight to the choice. */
    editing?: boolean
    onsaved: (display: SessionDisplay) => void
    onclose: () => void
  }

  let { groups, fields, display, canChange, editing = false, onsaved, onclose }: Props = $props()

  // svelte-ignore state_referenced_locally
  let draft = $state<SessionDisplay | null>(editing && canChange ? structuredClone($state.snapshot(display)) : null)
  let saving = $state(false)

  async function save() {
    if (!draft) return
    saving = true
    const answer = await saveSessionDisplay(draft)
    saving = false
    if (!answer.ok) {
      toast(answer.error, { tone: 'error' })
      return
    }
    onsaved(answer.value.session ?? {})
    draft = null
    toast(t('session.display.saved'))
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    if (draft) draft = null
    else onclose()
  }
</script>

<svelte:window {onkeydown} />

<div class="veil" role="presentation" onclick={(event) => event.target === event.currentTarget && onclose()}>
  <div class="dialog" role="dialog" aria-modal="true" aria-label={t('ui.session')} data-testid="session-dialog">
    <Panel title={draft ? t('session.display.title') : t('ui.session')} icon="globe">
      <div class="body">
        {#if draft}
          <SessionDisplayEditor value={draft} onchange={(next) => (draft = next)} />
          <div class="actions">
            <button type="button" onclick={() => (draft = null)} data-testid="session-display-cancel">{t('settings.cancel')}</button>
            <button type="button" class="primary" disabled={saving} onclick={save} data-testid="session-display-save">{t('pages.settings.save')}</button>
          </div>
        {:else}
          <SessionPanel {groups} {fields} />
        {/if}
      </div>
    </Panel>
    {#if canChange && !draft}
      <button type="button" class="corner edit" onclick={() => (draft = structuredClone($state.snapshot(display)))} title={t('session.display.edit')} aria-label={t('session.display.edit')} data-testid="session-display-edit">✎</button>
    {/if}
    <button type="button" class="corner close" onclick={onclose} aria-label={t('ui.close')}>×</button>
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

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  .actions button {
    min-height: 40px;
    padding: 0 16px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    font: inherit;
    cursor: pointer;
  }

  .actions .primary {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
  }

  .corner {
    position: absolute;
    top: 6px;
    width: 30px;
    height: 30px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    font-size: 18px;
    cursor: pointer;
  }

  .close {
    right: 8px;
  }

  .edit {
    right: 44px;
    font-size: 15px;
  }
</style>
