<script lang="ts">
  import { encode } from 'uqr'

  /** A QR code drawn here, in SVG: nothing is asked of any outside service. */
  let { text, size = 132, label }: { text: string; size?: number; label: string } = $props()

  /** One path of unit squares for the dark modules, with a quiet zone of 2 modules. */
  const qr = $derived.by(() => {
    const { data } = encode(text, { border: 2 })
    let path = ''
    data.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) path += `M${x} ${y}h1v1h-1z`
      }),
    )
    return { path, modules: data.length }
  })
</script>

<svg
  class="qr"
  width={size}
  height={size}
  viewBox="0 0 {qr.modules} {qr.modules}"
  role="img"
  aria-label={label}
  shape-rendering="crispEdges"
>
  <rect width={qr.modules} height={qr.modules} fill="#fff" />
  <path d={qr.path} fill="#000" />
</svg>

<style>
  .qr {
    display: block;
    border-radius: 4px;
  }
</style>
