import { describe, expect, it } from 'vitest'
import { MOBILE_HAMBURGER_NAV_ITEMS } from './mobile-hamburger-menu'
import { MOBILE_NAV_TABS } from './mobile-tab-bar'
import {
  DESKTOP_SIDEBAR_BACKDROP_CLASS,
  isDailyStartupBypassRoute,
} from './workspace-shell'

describe('workspace shell sidebar backdrop', () => {
  it('only spans the desktop sidebar width, not the full viewport', () => {
    expect(DESKTOP_SIDEBAR_BACKDROP_CLASS).toContain('w-[300px]')
    expect(DESKTOP_SIDEBAR_BACKDROP_CLASS).not.toContain('inset-0')
  })
})

describe('swarm navigation alias handling', () => {
  it('keeps /swarm as the only user-visible swarm entry in the mobile hamburger menu', () => {
    const swarm = MOBILE_HAMBURGER_NAV_ITEMS.find((item) => item.id === 'swarm')
    const swarm2 = MOBILE_HAMBURGER_NAV_ITEMS.find((item) => item.id === 'swarm2')

    expect(swarm?.to).toBe('/swarm')
    expect(swarm2).toBeUndefined()
  })

  it('keeps /swarm as the only user-visible swarm tab', () => {
    const swarm = MOBILE_NAV_TABS.find((item) => item.id === 'swarm')
    const swarm2 = MOBILE_NAV_TABS.find((item) => item.id === 'swarm2')

    expect(swarm?.to).toBe('/swarm')
    expect(swarm2).toBeUndefined()
  })
})

describe('workspace shell startup overlay bypass routes', () => {
  it('keeps daily workbench routes visible while backend checks finish', () => {
    expect(isDailyStartupBypassRoute('/')).toBe(true)
    expect(isDailyStartupBypassRoute('/dashboard')).toBe(true)
    expect(isDailyStartupBypassRoute('/dispatcher')).toBe(true)
    expect(isDailyStartupBypassRoute('/dispatcher?demo=1')).toBe(true)
    expect(isDailyStartupBypassRoute('/chat/main')).toBe(true)
    expect(isDailyStartupBypassRoute('/new')).toBe(true)
  })

  it('keeps lower-frequency utility routes eligible for the setup overlay', () => {
    expect(isDailyStartupBypassRoute('/files')).toBe(false)
    expect(isDailyStartupBypassRoute('/settings')).toBe(false)
  })
})
