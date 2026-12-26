<script lang="ts">
  import { onMount } from 'svelte'
  import { formatNumber, intlTag, t, tn } from '../lib/i18n/index.svelte'
  import { loadPlayTime, playDuration, type PlayTime } from '../lib/playtime'
  import {
    byDay,
    byHour,
    byMonth,
    calendar,
    dayOf,
    figures,
    hourLevel,
    lastYearPeriod,
    monthsOf,
    yearPeriod,
    yearsOf,
    type Cell,
    type StatSession,
  } from '../lib/stats'

  /** Statistics of the play time (ticket 488): from the history of the sessions, computed here. */

  let play = $state<PlayTime | null>(null)
  let failed = $state(false)
  onMount(async () => {
    const answer = await loadPlayTime()
    if (answer.ok) play = answer.value
    else failed = true
  })

  const now = new Date()
  const sessions = $derived<StatSession[]>(
    (play?.sessions ?? []).map((s) => ({
      startMs: s.startMs,
      seconds: s.seconds,
      estimated: s.estimated ?? s.imported ?? false,
      spans: s.spans,
    })),
  )
  const days = $derived(byDay(sessions))
  const hours = $derived(byHour(sessions))
  const months = $derived(byMonth(days))
  const fig = $derived(figures(sessions, days, now))
  const years = $derived(yearsOf(days))
  const dataFrom = $derived(play?.dataFromMs ?? sessions.reduce<number | null>((min, s) => (min === null || s.startMs < min ? s.startMs : min), null))

  type Tab = 'calendar' | 'hours' | 'months'
  let tab = $state<Tab>('calendar')
  /** `last`: the 12 months up to today; else a year. */
  let periodChoice = $state<'last' | number>('last')
  const period = $derived(periodChoice === 'last' ? lastYearPeriod(now) : yearPeriod(periodChoice))
  const weeks = $derived(calendar(period, days, dataFrom, now))
  const monthKeys = $derived(monthsOf(period))

  const tag = $derived(intlTag())
  const longDay = $derived(new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
  const mediumDay = $derived(new Intl.DateTimeFormat(tag, { dateStyle: 'medium' }))
  const shortMonth = $derived(new Intl.DateTimeFormat(tag, { month: 'short' }))
  const longMonth = $derived(new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' }))
  // Monday first: 5 January 2026 is a Monday.
  const weekdays = $derived(Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(new Date(2026, 0, 5 + i))))
  const weekdaysLong = $derived(Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(tag, { weekday: 'long' }).format(new Date(2026, 0, 5 + i))))

  const duration = (ms: number) => playDuration(Math.round(ms / 1000))
  const typedSeconds = $derived(Math.round((play?.startHours ?? 0) * 3600))

  // What the pointer or the keyboard points at, said under the chart.
  let pointed = $state<string | null>(null)

  function dayText(cell: Cell): string {
    const date = longDay.format(dayOf(cell.key))
    if (cell.state === 'none') return t('stats.day.none', { date })
    if (cell.state === 'zero') return t('stats.day.zero', { date })
    return t('stats.day.play', { date, time: duration(cell.ms), sessions: tn('stats.sessions', cell.sessions) }) + (cell.estimated ? ` ${t('stats.estimate')}` : '')
  }

  // Calendar geometry (SVG units).
  const CELL = 14
  const GAP = 3
  const LEFT = 34
  const TOP = 18
  const cells = $derived(weeks.flatMap((week, x) => week.map((cell, y) => (cell ? { cell, x, y } : null)).filter((c) => c !== null)))
  const calendarWidth = $derived(LEFT + weeks.length * (CELL + GAP))
  const monthLabels = $derived(
    weeks
      .map((week, x) => {
        const firstOfMonth = week.find((c) => c?.key.endsWith('-01'))
        return firstOfMonth ? { x, label: shortMonth.format(dayOf(firstOfMonth.key)) } : null
      })
      .filter((m) => m !== null),
  )
  let selected = $state<string | null>(null)
  function moveDay(event: KeyboardEvent): void {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1, Home: -1e9, End: 1e9 }[event.key]
    if (step === undefined || cells.length === 0) return
    event.preventDefault()
    const index = cells.findIndex((c) => c.cell.key === selected)
    const from = index < 0 ? cells.length - 1 : index
    const target = cells[Math.max(0, Math.min(cells.length - 1, from + (index < 0 ? 0 : step)))]!
    selected = target.cell.key
    pointed = dayText(target.cell)
  }

  // Weekday × hour.
  const HCELL = 22
  const hourMax = $derived(Math.max(0, ...hours))
  const hourLimits = $derived([1, 2, 3, 4].map((q) => (hourMax * q) / 4))
  let selectedHour = $state<number | null>(null)
  function hourText(i: number): string {
    const day = weekdaysLong[Math.floor(i / 24)]!
    const hour = i % 24
    return t('stats.hour.cell', { day, from: String(hour), to: String((hour + 1) % 24), time: duration(hours[i]!) })
  }
  function moveHour(event: KeyboardEvent): void {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -24, ArrowDown: 24 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    selectedHour = selectedHour === null ? 0 : Math.max(0, Math.min(7 * 24 - 1, selectedHour + step))
    pointed = hourText(selectedHour)
  }

  // Months.
  const monthMs = $derived(monthKeys.map((key) => ({ key, ms: months.get(key) ?? 0 })))
  const monthMax = $derived(Math.max(1, ...monthMs.map((m) => m.ms)))
  /** Round hours for the axis: 3 or 4 lines. */
  const monthStep = $derived.by(() => {
    const hoursMax = monthMax / 3_600_000
    for (const step of [1, 2, 5, 10, 20, 25, 50, 100, 200, 500]) if (hoursMax / step <= 4) return step
    return 1000
  })
  const monthTop = $derived(Math.max(monthStep, Math.ceil(monthMax / 3_600_000 / monthStep) * monthStep))
  /** Slots of the months, thin bars, and the plot's height over its baseline. */
  const SLOT = 64
  const BAR = 26
  const PLOT = 200
  const BASE = PLOT + 14
  const monthValues = $derived(monthMs.map((m) => ({ ...m, height: (m.ms / 3_600_000 / monthTop) * PLOT })))
  const monthLines = $derived(Array.from({ length: Math.round(monthTop / monthStep) + 1 }, (_, i) => ({ h: i * monthStep, y: BASE - ((i * monthStep) / monthTop) * PLOT })))
  let selectedMonth = $state<number | null>(null)
  function monthText(i: number): string {
    const m = monthValues[i]!
    return t('stats.month.cell', { month: longMonth.format(dayOf(`${m.key}-01`)), time: duration(m.ms) })
  }
  function moveMonth(event: KeyboardEvent): void {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    selectedMonth = selectedMonth === null ? monthValues.length - 1 : Math.max(0, Math.min(monthValues.length - 1, selectedMonth + step))
    pointed = monthText(selectedMonth)
  }

  function choose(next: Tab): void {
    tab = next
    pointed = null
  }
  const TABS: { id: Tab; label: 'stats.tab.calendar' | 'stats.tab.hours' | 'stats.tab.months' }[] = [
    { id: 'calendar', label: 'stats.tab.calendar' },
    { id: 'hours', label: 'stats.tab.hours' },
    { id: 'months', label: 'stats.tab.months' },
  ]
</script>

<section class="stats" data-testid="stats">
  <header>
    <h1>{t('stats.title')}</h1>
    {#if play && sessions.length > 0}
      <p class="note">
        {typedSeconds > 0 ? t('stats.typed', { time: playDuration(typedSeconds) }) : ''}
        {sessions.some((s) => s.estimated) ? t('stats.estimated') : ''}
      </p>
    {/if}
    {#if play?.setAside}<p class="warn" role="alert" data-testid="playtime-set-aside">{t('playtime.setAside', { file: play.setAside })}</p>{/if}
  </header>

  {#if failed}
    <p class="empty">{t('stats.failed')}</p>
  {:else if !play}
    <p class="empty">{t('app.waiting')}</p>
  {:else if sessions.length === 0}
    <div class="empty" data-testid="stats-empty">
      <p>{t('stats.empty')}</p>
      {#if typedSeconds > 0}<p>{t('stats.typed', { time: playDuration(typedSeconds) })}</p>{/if}
    </div>
  {:else}
    <dl class="figures">
      <div><dt>{t('stats.fig.total')}</dt><dd>{playDuration(play.totalSeconds)}</dd></div>
      <div><dt>{t('stats.fig.last7')}</dt><dd>{duration(fig.last7Ms)}</dd></div>
      <div><dt>{t('stats.fig.last30')}</dt><dd>{duration(fig.last30Ms)}</dd></div>
      <div><dt>{t('stats.fig.sessions')}</dt><dd>{formatNumber(fig.sessions)}</dd></div>
      <div><dt>{t('stats.fig.average')}</dt><dd>{duration(fig.averageMs)}</dd></div>
      <div>
        <dt>{t('stats.fig.longest')}</dt>
        <dd>{duration(fig.longestMs)}</dd>
        {#if fig.longestAt !== null}<span class="sub">{mediumDay.format(new Date(fig.longestAt))}</span>{/if}
      </div>
      <div><dt>{t('stats.fig.days')}</dt><dd>{formatNumber(fig.daysPlayed)}</dd></div>
      <div>
        <dt>{t('stats.fig.streak')}</dt>
        <dd>{tn('stats.days', fig.streak)}</dd>
        {#if fig.streakFrom}<span class="sub">{t('stats.fig.since', { date: mediumDay.format(dayOf(fig.streakFrom)) })}</span>{/if}
      </div>
    </dl>

    <div class="bar">
      <div class="tabs" role="tablist" aria-label={t('stats.title')}>
        {#each TABS as item (item.id)}
          <button type="button" role="tab" id="stats-tab-{item.id}" aria-selected={tab === item.id} aria-controls="stats-panel" onclick={() => choose(item.id)}>{t(item.label)}</button>
        {/each}
      </div>
      {#if tab !== 'hours'}
        <label class="period">
          {t('stats.period')}
          <select bind:value={periodChoice} onchange={() => (pointed = null)}>
            <option value="last">{t('stats.lastYear')}</option>
            {#each years as year (year)}<option value={year}>{year}</option>{/each}
          </select>
        </label>
      {/if}
    </div>

    <div class="panel" id="stats-panel" role="tabpanel" aria-labelledby="stats-tab-{tab}">
      {#if tab === 'calendar'}
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <!-- One tab stop per chart, the arrow keys move inside it (and the detail is read out below). -->
        <svg
          class="chart"
          viewBox="0 0 {calendarWidth} {TOP + 7 * (CELL + GAP)}"
          role="application"
          aria-label={t('stats.calendar.label')}
          tabindex="0"
          onkeydown={moveDay}
          onpointerover={(event) => {
            const key = (event.target as Element).getAttribute('data-key')
            const cell = cells.find((c) => c.cell.key === key)?.cell
            if (cell) {
              selected = cell.key
              pointed = dayText(cell)
            }
          }}
          onpointerleave={() => (pointed = null)}
          data-testid="stats-calendar"
        >
          {#each monthLabels as m (m.x)}<text class="axis" x={LEFT + m.x * (CELL + GAP)} y={11}>{m.label}</text>{/each}
          {#each [0, 2, 4] as d (d)}<text class="axis" x={LEFT - 6} y={TOP + d * (CELL + GAP) + CELL - 3} text-anchor="end">{weekdays[d]}</text>{/each}
          {#each cells as { cell, x, y } (cell.key)}
            <rect
              class={['day', cell.state, `l${cell.level}`, { selected: selected === cell.key }]}
              x={LEFT + x * (CELL + GAP)}
              y={TOP + y * (CELL + GAP)}
              width={CELL}
              height={CELL}
              rx="2"
              data-key={cell.key}
              data-state={cell.state}
            ><title>{dayText(cell)}</title></rect>
          {/each}
        </svg>
        <div class="legend" aria-hidden="true">
          <span><i class="day none"></i>{t('stats.legend.none')}</span>
          <span><i class="day zero"></i>{t('stats.legend.zero')}</span>
          <span><i class="day play l1"></i>{t('stats.legend.lt', { h: '1' })}</span>
          <span><i class="day play l2"></i>{t('stats.legend.range', { a: '1', b: '2' })}</span>
          <span><i class="day play l3"></i>{t('stats.legend.range', { a: '2', b: '4' })}</span>
          <span><i class="day play l4"></i>{t('stats.legend.ge', { h: '4' })}</span>
        </div>
      {:else if tab === 'hours'}
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <!-- One tab stop per chart, the arrow keys move inside it (and the detail is read out below). -->
        <svg
          class="chart"
          viewBox="0 0 {LEFT + 24 * HCELL + 8} {TOP + 7 * HCELL}"
          role="application"
          aria-label={t('stats.hour.label')}
          tabindex="0"
          onkeydown={moveHour}
          onpointerover={(event) => {
            const i = (event.target as Element).getAttribute('data-i')
            if (i !== null) {
              selectedHour = Number(i)
              pointed = hourText(selectedHour)
            }
          }}
          onpointerleave={() => (pointed = null)}
          data-testid="stats-hours"
        >
          {#each [0, 3, 6, 9, 12, 15, 18, 21] as h (h)}<text class="axis" x={LEFT + h * HCELL + 1} y={11}>{h} h</text>{/each}
          {#each weekdays as name, d (d)}<text class="axis" x={LEFT - 6} y={TOP + d * HCELL + HCELL - 7} text-anchor="end">{name}</text>{/each}
          {#each hours as ms, i (i)}
            <rect
              class={['day', ms > 0 ? 'play' : 'zero', `l${hourLevel(ms, hourMax)}`, { selected: selectedHour === i }]}
              x={LEFT + (i % 24) * HCELL + 1}
              y={TOP + Math.floor(i / 24) * HCELL + 1}
              width={HCELL - 3}
              height={HCELL - 3}
              rx="2"
              data-i={i}
            ><title>{hourText(i)}</title></rect>
          {/each}
        </svg>
        <div class="legend" aria-hidden="true">
          <span><i class="day zero"></i>{t('stats.legend.zero')}</span>
          {#each hourLimits as limit, q (q)}
            <span><i class="day play l{q + 1}"></i>{t('stats.legend.upTo', { time: duration(limit) })}</span>
          {/each}
        </div>
      {:else}
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <!-- One tab stop per chart, the arrow keys move inside it (and the detail is read out below). -->
        <svg
          class="chart"
          viewBox="0 0 {LEFT + 14 + monthValues.length * SLOT} {BASE + 26}"
          role="application"
          aria-label={t('stats.month.label')}
          tabindex="0"
          onkeydown={moveMonth}
          onpointerover={(event) => {
            const i = (event.target as Element).closest('[data-i]')?.getAttribute('data-i')
            if (i != null) {
              selectedMonth = Number(i)
              pointed = monthText(selectedMonth)
            }
          }}
          onpointerleave={() => (pointed = null)}
          data-testid="stats-months"
        >
          {#each monthLines as line (line.h)}
            <line class="grid" x1={LEFT} x2={LEFT + 14 + monthValues.length * SLOT} y1={line.y} y2={line.y} />
            <text class="axis" x={LEFT - 6} y={line.y + 4} text-anchor="end">{line.h} h</text>
          {/each}
          {#each monthValues as m, i (m.key)}
            <g data-i={i}>
              <rect class="hit" x={LEFT + 14 + i * SLOT} y="0" width={SLOT} height={BASE + 26} />
              {#if m.ms > 0}
                <path
                  class={['month', { selected: selectedMonth === i }]}
                  d="M{LEFT + 14 + i * SLOT + (SLOT - BAR) / 2} {BASE} v{-Math.max(0, m.height - 4)} q0 -4 4 -4 h{BAR - 8} q4 0 4 4 v{Math.max(0, m.height - 4)} z"
                ><title>{monthText(i)}</title></path>
              {/if}
              <text class="axis" x={LEFT + 14 + i * SLOT + SLOT / 2} y={BASE + 18} text-anchor="middle">{shortMonth.format(dayOf(`${m.key}-01`))}</text>
            </g>
          {/each}
        </svg>
      {/if}
      <p class="pointed" aria-live="polite" data-testid="stats-pointed">{pointed ?? t('stats.point')}</p>
    </div>
  {/if}
</section>

<style>
  .stats {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    padding: 12px 18px;
    min-height: 0;
  }

  header {
    display: flex;
    align-items: baseline;
    gap: 16px;
    flex-wrap: wrap;
  }

  h1 {
    margin: 0;
    font-size: 1.4rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .warn {
    margin: 0;
    color: var(--sd-warn);
  }

  .note,
  .empty {
    margin: 0;
    color: var(--sd-dim);
  }

  .figures {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }

  .figures > div {
    padding: 6px 12px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius);
    clip-path: var(--sd-control-clip, none);
    background: linear-gradient(var(--sd-panel-top), var(--sd-panel-bottom));
  }

  dt {
    color: var(--sd-label);
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  dd {
    margin: 0;
    display: inline;
    font-family: var(--sd-font-num);
    font-size: 1.5rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .sub {
    margin-left: 8px;
    color: var(--sd-dim);
    font-size: 0.85rem;
  }

  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }

  .tabs {
    display: flex;
    gap: 4px;
  }

  .tabs button,
  select {
    padding: 6px 14px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    font: inherit;
    cursor: pointer;
  }

  .tabs button[aria-selected='true'] {
    background: var(--sd-control-active);
    border-color: var(--sd-accent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), currentColor);
    background-image: var(--sd-active-texture, none);
    box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
  }

  .period {
    display: flex;
    gap: 8px;
    align-items: center;
    color: var(--sd-label);
  }

  .panel {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 10px;
    padding: 10px 12px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius);
    clip-path: var(--sd-control-clip, none);
    background: linear-gradient(var(--sd-panel-top), var(--sd-panel-bottom));
  }

  .chart {
    flex: 0 1 auto;
    min-height: 0;
    width: 100%;
    height: auto;
    max-height: 100%;
  }

  .chart:focus-visible {
    outline: 2px solid var(--sd-accent);
    outline-offset: 2px;
  }

  .axis {
    fill: var(--sd-dim);
    font-size: 10px;
  }

  .grid {
    stroke: var(--sd-line);
    stroke-width: 1;
  }

  /* One sequential hue, the theme's accent, stronger with more time. */
  .day {
    stroke: none;
  }

  .day.none {
    fill: transparent;
    stroke: var(--sd-line);
    stroke-dasharray: 2 2;
  }

  .day.zero {
    fill: var(--sd-control);
    stroke: var(--sd-line);
  }

  .day.play.l1 {
    fill: color-mix(in oklab, var(--sd-accent) 30%, var(--sd-control));
  }

  .day.play.l2 {
    fill: color-mix(in oklab, var(--sd-accent) 52%, var(--sd-control));
  }

  .day.play.l3 {
    fill: color-mix(in oklab, var(--sd-accent) 76%, var(--sd-control));
  }

  .day.play.l4 {
    fill: var(--sd-accent);
  }

  rect.selected,
  path.selected {
    stroke: var(--sd-fg);
    stroke-width: 1.5;
  }

  .month {
    fill: var(--sd-accent);
  }

  .hit {
    fill: transparent;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    color: var(--sd-label);
    font-size: 0.95rem;
  }

  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .legend i {
    display: inline-block;
    width: 14px;
    height: 14px;
    border-radius: 2px;
    border: 1px solid transparent;
  }

  .legend i.none {
    border: 1px dashed var(--sd-line);
  }

  .legend i.zero {
    background: var(--sd-control);
    border-color: var(--sd-line);
  }

  .legend i.l1 {
    background: color-mix(in oklab, var(--sd-accent) 30%, var(--sd-control));
  }

  .legend i.l2 {
    background: color-mix(in oklab, var(--sd-accent) 52%, var(--sd-control));
  }

  .legend i.l3 {
    background: color-mix(in oklab, var(--sd-accent) 76%, var(--sd-control));
  }

  .legend i.l4 {
    background: var(--sd-accent);
  }

  .pointed {
    margin: 0;
    min-height: 1.3em;
    color: var(--sd-fg);
  }
</style>
