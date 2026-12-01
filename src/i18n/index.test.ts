import { afterEach, describe, expect, it } from 'vitest'
import { L, pickLocale, setLocale } from './index'

afterEach(() => setLocale('tr'))

describe('L', () => {
  it('gives English by default and Turkish for tr', () => {
    setLocale('en')
    expect(L('Devam', 'Continue')).toBe('Continue')
    setLocale('tr')
    expect(L('Devam', 'Continue')).toBe('Devam')
  })
})

describe('pickLocale', () => {
  it('maps any Turkish code to tr and everything else to en', () => {
    expect(pickLocale('tr-TR')).toBe('tr')
    expect(pickLocale('de')).toBe('en')
    expect(pickLocale(null)).toBe('en')
  })
  it('lets ?lang= override the portal locale', () => {
    expect(pickLocale('tr', '?lang=en')).toBe('en')
    expect(pickLocale('en-US', '?lang=tr')).toBe('tr')
  })
})
