import { describe, it, expect } from 'vitest'
import { sumActiveSubscriptions, sumNetChange } from '../lib/subscriptions.js'

describe('sumActiveSubscriptions', () => {
  it('sums paying and trial subscriptions, also for rows without revenue', () => {
    const subs = {
      a: { all_active_subscriptions: 10, active_subscriptions: 7, gross_revenue: 100 },
      b: { all_active_subscriptions: 5, active_subscriptions: 5, mrr: 0, gross_revenue: 0 },
    }
    expect(sumActiveSubscriptions(subs, ['a', 'b', 'nope'])).toBe(15)
    expect(sumActiveSubscriptions(undefined, ['a'])).toBe(0)
  })
})

describe('sumNetChange', () => {
  const series = (counts) =>
    Object.fromEntries(
      counts.map((n, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, { all_active_subscriptions: n }]),
    )

  it('compares the last day with data to 7 days earlier, per product', () => {
    const report = {
      a: series([100, 101, 102, 103, 104, 105, 106, 107, 110, 0, 0]), // 2 days lag
      b: series([50, 50, 50, 50, 50, 50, 50, 50, 50, 48, 0]), // 1 day lag
    }
    expect(sumNetChange(report, ['a', 'b'])).toBe(110 - 101 + (48 - 50))
  })

  it('ignores unknown ids, empty products and missing reports', () => {
    expect(sumNetChange({ a: series([0, 0, 0]) }, ['a', 'nope'])).toBe(0)
    expect(sumNetChange(undefined, ['a'])).toBe(0)
  })
})
