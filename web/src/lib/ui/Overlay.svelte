<script lang="ts">
  import type { Overlay } from '../banner'

  /** A veil over the screen when its values are not the player's live state. */
  let { overlay }: { overlay: Overlay } = $props()
</script>

<div class="overlay" data-state={overlay.state} data-tone={overlay.tone} role="status">
  <strong>{overlay.label}</strong>
  <span>{overlay.detail}</span>
</div>

<style>
  .overlay {
    --tone: var(--sd-accent);

    position: absolute;
    inset: 0;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background: rgb(5 11 22 / 60%);
    backdrop-filter: grayscale(0.7);
    pointer-events: none;
  }

  [data-tone='warn'] {
    --tone: var(--sd-warn);
  }

  [data-tone='danger'] {
    --tone: var(--sd-danger);
  }

  strong {
    padding: 6px 18px;
    border: 1px solid var(--tone);
    border-radius: var(--sd-radius-control);
    background: var(--sd-control);
    font-size: 28px;
    letter-spacing: 0.2em;
    color: var(--tone);
  }

  span {
    font-size: 14px;
    color: var(--sd-label);
  }

  [data-state='stale'] {
    background: rgb(5 11 22 / 35%);
  }
</style>
