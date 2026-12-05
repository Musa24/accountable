/** How numbers, dates and times read (spec 5.4). */

import { differenceInCalendarDays, differenceInMinutes, format, isSameDay, parseISO } from 'date-fns'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** "$12,500". Money always shows its currency. */
export function money(value: number): string {
  const sign = value < 0 ? '-' : ''
  return `${sign}$${whole.format(Math.abs(Math.round(value)))}`
}

/** "$1.2M", "$450K", "$950": for tiles and chart axes, with the full amount on hover. */
export function shortMoney(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}$${trim((abs / 1_000_000).toFixed(1))}M`
  if (abs >= 1_000) return `${sign}$${trim((abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1))}K`
  return `${sign}$${Math.round(abs)}`
}

function trim(text: string): string {
  return text.replace(/\.0$/, '')
}

export function percent(value: number): string {
  return `${Math.round(value)}%`
}

/** "1,250". */
export function number(n: number): string {
  return whole.format(n)
}

/** "4 contacts", "1 deal". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${whole.format(n)} ${n === 1 ? one : many}`
}

/** A date from the API ('2026-12-05'), read as a day on this computer, not midnight UTC. */
export function toDay(value: string): Date {
  return parseISO(value)
}

export function isoDay(value: Date): string {
  return format(value, 'yyyy-MM-dd')
}

/** "Dec 5, 2026" */
export function date(value: string): string {
  return format(toDay(value), 'MMM d, yyyy')
}

/** "Saturday, December 5, 2026" */
export function longDate(value: string): string {
  return format(toDay(value), 'EEEE, MMMM d, yyyy')
}

/** "2:30 PM" */
export function time(value: string): string {
  return format(parseISO(value), 'h:mm a')
}

/** "Dec 5, 2026, 2:30 PM" */
export function dateTime(value: string): string {
  return format(parseISO(value), 'MMM d, yyyy, h:mm a')
}

/** "Just now", "5 minutes ago", "2 hours ago", "Yesterday", "3 days ago", then the date. */
export function ago(value: string, now: Date = new Date()): string {
  const then = parseISO(value)
  const minutes = differenceInMinutes(now, then)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  const hours = Math.floor(minutes / 60)
  if (isSameDay(now, then) || hours < 6) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = differenceInCalendarDays(now, then)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return format(then, 'MMM d, yyyy')
}

/** "1 day late", "12 days late" */
export function daysLate(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'} late`
}

/** When a follow-up is due: "4 days overdue", "Today", "Tomorrow", "Thu, Dec 10". */
export function due(followUp: string, today: string): string {
  const days = differenceInCalendarDays(toDay(followUp), toDay(today))
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} overdue`
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return format(toDay(followUp), 'EEE, MMM d')
}

/** A value for a datetime-local input, in this computer's time. */
export function localInput(value: Date): string {
  return format(value, "yyyy-MM-dd'T'HH:mm")
}
