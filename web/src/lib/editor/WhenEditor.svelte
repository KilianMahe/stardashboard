<script lang="ts">
  import { fieldDef, type FieldDef } from '../catalog'
  import { t, type Key } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import {
    CONDITIONS,
    contextLabel,
    MAX_RULES,
    MAX_RULE_VALUES,
    NUMBER_OPS,
    STATE_OPS,
    choiceLabel,
    isRule,
    ruleChoices,
    ruleKind,
    ruleMet,
    ruleValue,
    type Condition,
    type Context,
    type Rule,
    type RuleOp,
  } from '../screens/when'
  import FieldSelect from './FieldSelect.svelte'

  /**
   * When a widget shows: the contexts (one of them), then conditions on the game's data, all of
   * them or at least one. With the live data, each condition says whether it is met now. A
   * condition never triggers a game action: it only shows or hides the widget.
   */
  interface Props {
    when: readonly Condition[] | undefined
    whenMode: 'all' | 'any' | undefined
    /** The data the widget shows: the first choice for a new condition. */
    field?: string
    /** Offer the contexts (the overlay has its own context choice: only the quantum jump and the atmosphere here). */
    viewConditions?: boolean
    /** Live data, to say whether each condition is met now. */
    fields?: Fields
    onchange: (changes: { when?: Condition[]; whenMode?: 'all' | 'any' }) => void
  }

  let { when, whenMode, field, viewConditions = true, fields, onchange }: Props = $props()

  const list = $derived([...(when ?? [])])
  const contexts = $derived(list.filter((c): c is Context => !isRule(c)))
  const rules = $derived(list.filter(isRule))
  const contextRows = $derived(viewConditions ? CONDITIONS : (['quantum', 'atmosphere'] as const))
  const contextName = contextLabel

  const OP_KEYS: Record<RuleOp, Key> = {
    above: 'editor.when.op.above',
    below: 'editor.when.op.below',
    between: 'editor.when.op.between',
    equal: 'editor.when.op.equal',
    notEqual: 'editor.when.op.notEqual',
    is: 'editor.when.op.is',
    isNot: 'editor.when.op.isNot',
  }

  function emit(nextContexts: readonly Context[], nextRules: readonly Rule[], mode = whenMode) {
    const ordered = CONDITIONS.filter((c) => nextContexts.includes(c))
    const all: Condition[] = [...ordered, ...nextRules]
    onchange({ when: all.length > 0 ? all : undefined, whenMode: nextRules.length > 1 && mode === 'any' ? 'any' : undefined })
  }

  function setContext(context: Context, on: boolean) {
    emit(on ? [...contexts, context] : contexts.filter((c) => c !== context), rules)
  }

  /** A fresh condition on a field: « above » its half for a number, its first state otherwise. */
  function freshRule(id: string): Rule {
    const def = fieldDef(id)
    if (ruleKind(def) === 'number') return { field: id, op: 'below', value: def?.low?.warning ?? 0 }
    const choices = ruleChoices(def)
    return { field: id, op: 'is', values: [choices?.[0] ?? 'true'] }
  }

  function setRule(index: number, next: Rule) {
    emit(
      contexts,
      rules.map((r, i) => (i === index ? next : r)),
    )
  }

  function setField(index: number, id: string | undefined) {
    if (!id) return
    setRule(index, freshRule(id))
  }

  function setOp(index: number, op: RuleOp) {
    const rule = rules[index]!
    if ((NUMBER_OPS as readonly string[]).includes(op)) {
      const value = rule.value ?? 0
      setRule(index, op === 'between' ? { field: rule.field, op, value, to: rule.to ?? value } : { field: rule.field, op, value })
    } else setRule(index, { field: rule.field, op, values: rule.values ?? freshRule(rule.field).values })
  }

  function num(text: string): number | undefined {
    const n = Number(text.replace(',', '.'))
    return text.trim() === '' || !Number.isFinite(n) ? undefined : n
  }

  function toggleValue(index: number, value: string, on: boolean) {
    const rule = rules[index]!
    const values = (rule.values ?? []).filter((v) => v !== value)
    if (on) values.push(value)
    if (values.length === 0) return
    setRule(index, { ...rule, values })
  }

  function setTexts(index: number, text: string) {
    const values = text
      .split(';')
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, MAX_RULE_VALUES)
    if (values.length === 0) return
    setRule(index, { ...rules[index]!, values })
  }

  /** Now: met, not met, or no data (then not met). */
  function status(rule: Rule): 'met' | 'unmet' | 'absent' | null {
    if (!fields) return null
    if (ruleValue(fields, rule.field) === null) return 'absent'
    return ruleMet(rule, fields) ? 'met' : 'unmet'
  }

  const STATUS_KEYS = { met: 'editor.when.status.met', unmet: 'editor.when.status.unmet', absent: 'editor.when.status.absent' } as const
  const ops = (def: FieldDef | undefined) => (ruleKind(def) === 'number' ? NUMBER_OPS : STATE_OPS)
</script>

<div class="when" data-testid="when-editor">
  <fieldset data-testid="widget-when">
    <legend>{t('editor.inspector.when')}</legend>
    <p class="hint">{t(viewConditions ? 'editor.inspector.when.hint' : 'editor.inspector.when.hintOverlay')}</p>
    {#each contextRows as context (context)}
      <label class="check">
        <input type="checkbox" checked={contexts.includes(context)} onchange={(e) => setContext(context, e.currentTarget.checked)} />
        {contextName(context)}
      </label>
    {/each}
  </fieldset>

  <fieldset data-testid="when-rules">
    <legend>{t('editor.when.rules')}</legend>
    <p class="hint">{t('editor.when.rules.hint')}</p>
    {#if rules.length > 1}
      <label class="row">
        <span>{t('editor.when.mode')}</span>
        <select data-testid="when-mode" value={whenMode ?? 'all'} onchange={(e) => emit(contexts, rules, e.currentTarget.value as 'all' | 'any')}>
          <option value="all">{t('editor.when.mode.all')}</option>
          <option value="any">{t('editor.when.mode.any')}</option>
        </select>
      </label>
    {/if}
    {#each rules as rule, i (i)}
      {const def = $derived(fieldDef(rule.field))}
      {const choices = $derived(ruleChoices(def))}
      {const now = $derived(status(rule))}
      <div class="rule" data-testid="when-rule">
        <FieldSelect label={t('editor.when.field', { n: i + 1 })} value={rule.field} onchange={(id) => setField(i, id)} />
        <label class="row">
          <span>{t('editor.when.op')}</span>
          <select data-testid="when-op" value={rule.op} onchange={(e) => setOp(i, e.currentTarget.value as RuleOp)}>
            {#each ops(def) as op (op)}<option value={op}>{t(OP_KEYS[op])}</option>{/each}
          </select>
        </label>
        {#if ruleKind(def) === 'number'}
          <div class="values">
            <label>
              <span>{t(rule.op === 'between' ? 'editor.when.from' : 'editor.when.value')}{def?.unit ? ` (${def.unit})` : ''}</span>
              <input type="number" step="any" data-testid="when-value" value={rule.value ?? ''} onchange={(e) => setRule(i, { ...rule, value: num(e.currentTarget.value) ?? 0 })} />
            </label>
            {#if rule.op === 'between'}
              <label>
                <span>{t('editor.when.to')}</span>
                <input type="number" step="any" data-testid="when-to" value={rule.to ?? ''} onchange={(e) => setRule(i, { ...rule, to: num(e.currentTarget.value) ?? 0 })} />
              </label>
            {/if}
          </div>
        {:else if choices}
          <div class="choices" role="group" aria-label={t('editor.when.values')}>
            {#each choices as choice (choice)}
              <label class="check">
                <input
                  type="checkbox"
                  checked={(rule.values ?? []).includes(choice)}
                  disabled={(rule.values ?? []).length === 1 && (rule.values ?? []).includes(choice)}
                  onchange={(e) => toggleValue(i, choice, e.currentTarget.checked)}
                />
                {choiceLabel(choice)}
              </label>
            {/each}
          </div>
        {:else}
          <label class="row">
            <span>{t('editor.when.values')}</span>
            <input type="text" maxlength="400" data-testid="when-texts" value={(rule.values ?? []).join('; ')} placeholder={t('editor.when.texts')} onchange={(e) => setTexts(i, e.currentTarget.value)} />
          </label>
        {/if}
        <div class="foot">
          {#if now}
            <span class="status" data-status={now} data-testid="when-status">{t(STATUS_KEYS[now])}</span>
          {/if}
          <button type="button" class="small" onclick={() => emit(contexts, rules.filter((_, j) => j !== i))}>{t('editor.inspector.remove')}</button>
        </div>
      </div>
    {/each}
    {#if rules.length < MAX_RULES}
      <button type="button" class="small" data-testid="when-add" onclick={() => emit(contexts, [...rules, freshRule(field ?? 'shields')])}>{t('editor.when.add')}</button>
    {/if}
  </fieldset>
</div>

<style>
  .when {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  fieldset {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 8px 10px 10px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 6px;
    clip-path: var(--sd-control-clip, none);
  }

  legend {
    padding: 0 4px;
    color: var(--sd-label);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .hint {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.75rem;
  }

  .rule {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 0;
    border-top: 1px dashed var(--sd-line);
  }

  .row,
  .values label {
    display: grid;
    grid-template-columns: 90px minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    color: var(--sd-dim);
    font-size: 0.8rem;
  }

  .values {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--sd-fg);
    font-size: 0.8rem;
  }

  .check input {
    width: 18px;
    height: 18px;
  }

  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .status {
    font-size: 0.75rem;
  }

  .status[data-status='met'] {
    color: var(--sd-ok);
  }

  .status[data-status='unmet'] {
    color: var(--sd-dim);
  }

  .status[data-status='absent'] {
    color: var(--sd-warn);
  }

  input,
  select {
    min-width: 0;
    height: 30px;
    padding: 0 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-fg);
    font: inherit;
    font-size: 0.85rem;
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 30px;
    padding: 0 10px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control, 4px);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-label);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
</style>
