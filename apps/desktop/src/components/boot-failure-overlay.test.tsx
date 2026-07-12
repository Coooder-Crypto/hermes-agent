import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { $desktopBoot } from '@/store/boot'
import { $desktopOnboarding } from '@/store/onboarding'

import { BootFailureOverlay } from './boot-failure-overlay'

// Remote-backend users hit a hard boot failure that isn't OAuth reauth (token
// auth, wrong URL, unreachable host). Before this escape hatch the overlay only
// offered local-centric Retry/Repair/Use-local and painted over Settings, so
// the only fix was hand-editing connection.json. The "Connection settings"
// action routes to Settings → Gateway, and the overlay steps aside while it's
// open so the controls are reachable.

function failBoot() {
  $desktopBoot.set({
    error: 'Could not connect to Hermes gateway',
    fakeMode: false,
    message: 'boot failed',
    phase: 'renderer.error',
    progress: 40,
    running: false,
    timestamp: Date.now(),
    visible: true
  })
}

beforeEach(() => {
  $desktopOnboarding.set({
    configured: true,
    flow: { status: 'idle' },
    mode: 'oauth',
    providers: null,
    reason: null,
    requested: false,
    firstRunSkipped: false,
    manual: false,
    localEndpoint: false
  })
  failBoot()
})

afterEach(cleanup)

describe('BootFailureOverlay connection-settings escape hatch', () => {
  it('routes to gateway settings when the action is available', () => {
    const onOpenConnectionSettings = vi.fn()
    render(<BootFailureOverlay onOpenConnectionSettings={onOpenConnectionSettings} />)

    fireEvent.click(screen.getByRole('button', { name: /connection settings/i }))
    expect(onOpenConnectionSettings).toHaveBeenCalledOnce()
  })

  it('steps aside while Settings is open so its controls are reachable', () => {
    const { container } = render(<BootFailureOverlay onOpenConnectionSettings={vi.fn()} settingsOpen />)
    expect(container.firstChild).toBeNull()
  })

  it('omits the action in a bare render (no handler wired)', () => {
    render(<BootFailureOverlay />)
    expect(screen.queryByRole('button', { name: /connection settings/i })).toBeNull()
  })
})
