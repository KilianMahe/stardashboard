import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import TabletAddress from './TabletAddress.svelte'

describe('tablet address', () => {
  it('shows the address to open and its QR code, drawn here', () => {
    const { body } = render(TabletAddress, { props: { addresses: ['http://192.168.1.20:2943/'] } })
    expect(body).toContain('http://192.168.1.20:2943/')
    expect(body).toContain('aria-label="QR code de http://192.168.1.20:2943/"')
    expect(body).toMatch(/<path d="M\d+ \d+h1v1h-1z/)
    expect(body).not.toContain('https://')
  })

  it('shows nothing without an address', () => {
    const { body } = render(TabletAddress, { props: { addresses: [] } })
    expect(body).not.toContain('tablet-address')
  })
})
