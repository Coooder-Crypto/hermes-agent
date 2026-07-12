import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

  it('drops local-only Repair for a remote (token) failure, leading with Connection settings', async () => {
    const original = window.hermesDesktop
    const desktop = {
      getRecentLogs: async () => ({ lines: [] }),
      getConnectionConfig: async () => ({
        envOverride: false,
        mode: 'remote',
        profile: null,
        remoteAuthMode: 'token',
        remoteOauthConnected: false,
        remoteTokenPreview: null,
        remoteTokenSet: true,
        remoteUrl: 'http://100.116.104.53:9191',
        cloudOrg: ''
      })
    }
    Object.defineProperty(window, 'hermesDesktop', { configurable: true, value: desktop })

    try {
      render(<BootFailureOverlay onOpenConnectionSettings={vi.fn()} />)

      // Remote failure: the local installer repair can't help, so it's gone.
      await waitFor(() => expect(screen.queryByRole('button', { name: /repair/i })).toBeNull())
      expect(screen.getByRole('button', { name: /connection settings/i })).toBeTruthy()
      expect(screen.getByRole('button', { name: /use local gateway/i })).toBeTruthy()
    } finally {
      Object.defineProperty(window, 'hermesDesktop', { configurable: true, value: original })
    }
  })
})
