<script lang="ts">
  import type { BridgeClient } from '../lib/bridge.svelte'
  import { debugRows } from '../lib/debug'
  import { currentViewport } from '../lib/viewport'

  /** Every field of the catalog with its raw value and its text, live: for development. */
  let { bridge }: { bridge: BridgeClient } = $props()

  let query = $state('')
  let missingOnly = $state(false)

  const rows = $derived(debugRows(bridge.fields, query).filter((row) => !missingOnly || !row.received))
  const actions = $derived([...(bridge.status?.actions ?? [])].sort())
  let viewport = $state(currentViewport())
  const received = $derived(debugRows(bridge.fields).filter((row) => row.received).length)
</script>

<svelte:window onresize={() => (viewport = currentViewport())} />

<section class="debug">
  <header>
    <h1>Champs de télémétrie</h1>
    <span class="count"><span class="sd-num">{received}</span> reçus · seq <span class="sd-num">{bridge.seq}</span></span>
    <input type="search" placeholder="Filtrer (id, libellé, chemin)" bind:value={query} aria-label="Filtrer les champs" />
    <label><input type="checkbox" bind:checked={missingOnly} /> Non reçus seulement</label>
  </header>
  <p class="window" data-testid="viewport">
    Fenêtre : <span class="sd-num">{viewport.width} × {viewport.height}</span> px CSS · échelle
    <span class="sd-num">{viewport.scale / 100}</span> · {viewport.agent}
  </p>
  <details class="actions">
    <summary><span class="sd-num">{actions.length}</span> actions proposées par le jeu</summary>
    <p>{actions.join(' · ') || 'Aucune : jeu non connecté ou liste vide.'}</p>
  </details>
  <div class="scroll">
    <table>
      <thead>
        <tr>
          <th>Id</th>
          <th>Libellé</th>
          <th>Valeur brute</th>
          <th>Texte</th>
          <th>Unité</th>
          <th>Action</th>
          <th>Source</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.id)}
          <tr data-received={row.received}>
            <td class="id">{row.id}</td>
            <td title={row.longLabel}>{row.label || row.longLabel}</td>
            <td class="raw">{row.raw}</td>
            <td>{row.text}</td>
            <td>{row.unit}</td>
            <td class={{ offered: row.action !== '' && row.action.split(' / ').every((a) => actions.includes(a)) }}>{row.action}</td>
            <td class="source">{row.source}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>

<style>
  .window {
    margin: 0;
    font-size: 13px;
    color: var(--sd-dim);
  }

  .actions {
    font-size: 12px;
    color: var(--sd-dim);
  }

  .actions p {
    margin: 6px 0 0;
    line-height: 1.6;
  }

  .offered {
    color: var(--sd-ok);
  }

  .debug {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
    height: 100%;
    padding: 12px 14px;
  }

  header {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
  }

  h1 {
    margin: 0;
    font-size: 16px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--sd-label);
  }

  .count {
    flex: 1;
    color: var(--sd-dim);
  }

  input[type='search'] {
    width: 280px;
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
    background: var(--sd-control);
    color: var(--sd-fg);
    font: inherit;
  }

  label {
    color: var(--sd-dim);
  }

  .scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  th {
    position: sticky;
    top: 0;
    padding: 6px 8px;
    background: var(--sd-panel-top);
    color: var(--sd-label);
    text-align: left;
    font-weight: 600;
    letter-spacing: 0.08em;
  }

  td {
    padding: 3px 8px;
    border-top: 1px solid var(--sd-track);
    vertical-align: top;
  }

  tr[data-received='false'] {
    color: var(--sd-muted);
  }

  .id,
  .raw,
  .source {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 12px;
  }

  .raw {
    max-width: 360px;
    overflow-wrap: anywhere;
  }

  .source {
    color: var(--sd-dim);
  }
</style>
