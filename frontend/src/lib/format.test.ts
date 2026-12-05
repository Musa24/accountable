import { describe, expect, it } from 'vitest'
import { ago, date, daysLate, due, longDate, money, percent, shortMoney, time } from './format.ts'

describe('money', () => {
  it('shows dollars with separators', () => {
    expect(money(12_500)).toBe('$12,500')
    expect(money(0)).toBe('$0')
    expect(money(1_100_000)).toBe('$1,100,000')
  })

  it('shortens for tiles and axes', () => {
    expect(shortMoney(1_200_000)).toBe('$1.2M')
    expect(shortMoney(2_000_000)).toBe('$2M')
    expect(shortMoney(450_000)).toBe('$450K')
    expect(shortMoney(12_500)).toBe('$12.5K')
    expect(shortMoney(50_000)).toBe('$50K')
    expect(shortMoney(950)).toBe('$950')
    expect(shortMoney(0)).toBe('$0')
  })
})

it('shows percentages', () => {
  expect(percent(75)).toBe('75%')
  expect(percent(0)).toBe('0%')
})

describe('dates and times', () => {
  it('shows a date as the day it is, not shifted by time zone', () => {
    expect(date('2026-12-05')).toBe('Dec 5, 2026')
    expect(date('2027-01-01')).toBe('Jan 1, 2027')
    expect(longDate('2026-12-05')).toBe('Saturday, December 5, 2026')
  })

  it('shows a time on a 12-hour clock', () => {
    expect(time(new Date(2026, 11, 5, 14, 30).toISOString())).toBe('2:30 PM')
    expect(time(new Date(2026, 11, 5, 9, 5).toISOString())).toBe('9:05 AM')
  })

  it('says how long ago', () => {
    const now = new Date(2026, 11, 5, 15, 0)
    const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
    expect(ago(at(5, 14, 59), new Date(2026, 11, 5, 14, 59, 30))).toBe('Just now')
    expect(ago(at(5, 14, 59), now)).toBe('1 minute ago')
    expect(ago(at(5, 13), now)).toBe('2 hours ago')
    expect(ago(at(4, 10), now)).toBe('Yesterday')
    expect(ago(at(2, 10), now)).toBe('3 days ago')
    expect(ago(at(1, 10), new Date(2026, 11, 20, 9))).toBe('Dec 1, 2026')
  })
})

it('says how late a deal is', () => {
  expect(daysLate(1)).toBe('1 day late')
  expect(daysLate(12)).toBe('12 days late')
})

describe('follow-up due labels', () => {
  const today = '2026-12-05'

  it('counts overdue days', () => {
    expect(due('2026-12-01', today)).toBe('4 days overdue')
    expect(due('2026-12-04', today)).toBe('1 day overdue')
  })

  it('says today and tomorrow', () => {
    expect(due('2026-12-05', today)).toBe('Today')
    expect(due('2026-12-06', today)).toBe('Tomorrow')
  })

  it('gives the day and date after that', () => {
    expect(due('2026-12-10', today)).toBe('Thu, Dec 10')
  })

  it('works across a month end and a year end', () => {
    expect(due('2027-01-01', '2026-12-31')).toBe('Tomorrow')
    expect(due('2026-11-30', '2026-12-01')).toBe('1 day overdue')
  })
})
