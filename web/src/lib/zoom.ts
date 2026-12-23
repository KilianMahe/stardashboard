// How much smaller the whole page is drawn so that it fits a small window (a tablet) without
// scrolling and without cutting widgets: the layout is the one of a larger window, scaled down.

/** Narrowest layout: below, the page is drawn smaller. */
export const LAYOUT_WIDTH = 1280
/** Least height of a grid row of the dashboard, in layout pixels (as on a 1600 × 900 window). */
export const ROW_MIN = 84
/** Top bar, view tabs and footer around the dashboard grid. */
export const CHROME_HEIGHT = 132
/** Gap between rows and the grid's padding, as in `app.css` and `ScreenView`. */
const GAP = 10
const GRID_PADDING = 26
/** Never smaller than this: text would be too small to read. */
export const MIN_ZOOM = 0.5

/** Layout height the statistics page needs, chrome included: it shows whole, without scrolling. */
export const STATS_HEIGHT = 760

/** Zoom (at most 1) for a page that needs `needed` layout pixels in height and 1280 in width. */
export function fitZoomTo(width: number, height: number, needed: number): number {
  const zoom = Math.min(1, width / LAYOUT_WIDTH, height / needed)
  return Math.max(MIN_ZOOM, Math.floor(zoom * 1000) / 1000)
}

/** Layout height the dashboard needs for `rows` grid rows. */
export function dashboardHeight(rows: number): number {
  return CHROME_HEIGHT + rows * ROW_MIN + (rows - 1) * GAP + GRID_PADDING
}

/**
 * Zoom (at most 1) for a window of `width` × `height` CSS pixels. With `rows`, the dashboard must
 * also fit in height; other pages (`rows` null) scroll inside their own panel.
 */
export function fitZoom(width: number, height: number, rows: number | null): number {
  let zoom = Math.min(1, width / LAYOUT_WIDTH)
  if (rows !== null) zoom = Math.min(zoom, height / dashboardHeight(rows))
  return Math.max(MIN_ZOOM, Math.floor(zoom * 1000) / 1000)
}
