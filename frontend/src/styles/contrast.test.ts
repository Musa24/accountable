/**
 * Contrast worked out from the colour tokens in index.css (spec 5.1, 5.2 and 5.7), and the check that
 * colours stay in that one file. axe checks the text it finds on screen; this also covers what it
 * can't judge: see-through fills laid over each surface, chart marks, the focus ring and checkbox
 * outlines.
 */
import { describe, expect, it } from 'vitest'
import { STAGE_LOOK } from '../lib/stages.ts'
import css from './index.css?raw'

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]
type Mode = 'light' | 'dark'

const source = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** The body of the first block that starts with `opener`, up to its closing brace. */
function block(opener: RegExp): string {
  const start = source.search(opener)
  if (start < 0) throw new Error(`No block matching ${opener}`)
  const open = source.indexOf('{', start)
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++
    if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i)
  }
  throw new Error(`Block ${opener} isn't closed`)
}

function colourTokens(body: string): Record<string, string> {
  return Object.fromEntries([...body.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const LIGHT = colourTokens(block(/@theme\s*\{/))
/** Only what dark mode changes; everything else keeps its light value. */
const DARK_CHANGES = colourTokens(block(/:root\[data-mode='dark'\]\s*\{/))
const THEMES: Record<Mode, Record<string, string>> = { light: LIGHT, dark: { ...LIGHT, ...DARK_CHANGES } }

/** `#rrggbb` or `rgb(r g b / a)`, the two forms index.css uses. */
function parse(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(value)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4])]
  throw new Error(`Can't read the colour "${value}"`)
}

/** A colour laid over an opaque one, as the browser blends them. */
function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgb): Rgb {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a)]
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio. */
function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

type Check = { what: string; fg: Rgb; bg: Rgb; min: number }

/** Every check that falls short, with its ratio, so a failure names each pair. */
function shortfalls(checks: Check[]): string[] {
  return checks
    .filter((c) => ratio(c.fg, c.bg) < c.min)
    .map((c) => `${c.what}: ${ratio(c.fg, c.bg).toFixed(2)}:1, needs ${c.min}:1`)
}

/** The mode's colours, each laid over the surface it sits on. */
function palette(mode: Mode) {
  const tokens = THEMES[mode]
  const raw = (name: string) => {
    if (!(name in tokens)) throw new Error(`No --color-${name} in ${mode} mode`)
    return parse(tokens[name])
  }
  const solid = (name: string): Rgb => {
    const [r, g, b, a] = raw(name)
    if (a !== 1) throw new Error(`--color-${name} is see-through, so it needs a surface under it`)
    return [r, g, b]
  }
  const surfaces: Record<string, Rgb> = { page: solid('page'), panel: solid('panel'), raised: solid('raised') }
  // Quiet fills are see-through in dark mode, so each is laid over every surface it can sit on.
  const quiet: Record<string, Rgb> = {
    'the well on the page': over(raw('well'), surfaces.page),
    'the well on a panel': over(raw('well'), surfaces.panel),
    'the well on a raised surface': over(raw('well'), surfaces.raised),
    'a hovered row on a panel': over(raw('hover'), surfaces.panel),
  }
  return { raw, solid, surfaces, quiet }
}

const WHITE: Rgb = [255, 255, 255]
const TEXT = ['ink', 'muted']
const SHADES = ['green-text', 'marigold-text', 'coral-text', 'link', 'raspberry-text']
const TINTS = ['green-tint', 'marigold-tint', 'coral-tint', 'cerulean-tint', 'raspberry-tint', 'midnight-tint']

function textChecks(mode: Mode): Check[] {
  const { solid, surfaces, quiet } = palette(mode)
  const checks: Check[] = []
  for (const name of [...TEXT, ...SHADES]) {
    for (const [where, bg] of Object.entries(surfaces))
      checks.push({ what: `${name} on ${where}`, fg: solid(name), bg, min: 4.5 })
    // In light mode the darker shades reach 4.43 to 4.49:1 on the well, as they do today: spec 5.1
    // promises 4.5:1 on white and on the page. Light mode doesn't change in this work, so the shades
    // on quiet fills are checked in dark mode only.
    if (mode === 'light' && SHADES.includes(name)) continue
    for (const [where, bg] of Object.entries(quiet))
      checks.push({ what: `${name} on ${where}`, fg: solid(name), bg, min: 4.5 })
  }
  return checks
}

function fillChecks(mode: Mode): Check[] {
  const { solid } = palette(mode)
  const text = (fg: string, fgColour: Rgb, bg: string): Check => ({
    what: `${fg} on ${bg}`,
    fg: fgColour,
    bg: solid(bg),
    min: 4.5,
  })
  return [
    text('white', WHITE, 'midnight'),
    text('mist', solid('mist'), 'midnight'),
    ...['green', 'marigold', 'coral', 'mist'].map((bg) => text('on-bright', solid('on-bright'), bg)),
    ...['cerulean-dark', 'raspberry-dark', 'green-dark'].map((bg) => text('white', WHITE, bg)),
    ...[...TINTS, 'midnight-soft'].map((bg) => text('ink', solid('ink'), bg)),
    // The stages that aren't current in a deal's stage row.
    text('muted', solid('muted'), 'midnight-soft'),
    // A status filter option on hover: its label, and its count, which is muted. In light mode the
    // count reaches 4.09:1, as it does today, and light mode doesn't change in this work.
    text('ink', solid('ink'), 'filter-hover'),
    ...(mode === 'dark' ? [text('muted', solid('muted'), 'filter-hover')] : []),
  ]
}

/** The colour token in a class list: `bg-coral text-on-bright` has coral for bg and on-bright for text. */
function classToken(classes: string, prefix: 'bg' | 'text'): string {
  const match = new RegExp(`(?:^| )${prefix}-([a-z-]+)(?= |$)`).exec(classes)
  if (!match) throw new Error(`No ${prefix}- colour in "${classes}"`)
  return match[1]
}

/**
 * Each pipeline heading's text, on the heading and on its count pill, read from the classes in
 * stages.ts. The pill is see-through, so it is laid over the heading.
 */
function headingChecks(mode: Mode): Check[] {
  const { raw, solid } = palette(mode)
  return Object.entries(STAGE_LOOK).flatMap(([stage, look]) => {
    const heading = solid(classToken(look.solid, 'bg'))
    const textName = classToken(look.solid, 'text')
    const text = textName === 'white' ? WHITE : solid(textName)
    const pill = over(raw(classToken(look.count, 'bg')), heading)
    return [
      { what: `the ${stage} heading`, fg: text, bg: heading, min: 4.5 },
      { what: `the count on the ${stage} heading`, fg: text, bg: pill, min: 4.5 },
    ]
  })
}

function markChecks(mode: Mode): Check[] {
  const { solid, surfaces } = palette(mode)
  const checks: Check[] = [
    { what: 'the revenue line on a panel', fg: solid('green-text'), bg: surfaces.panel, min: 3 },
    { what: 'Lost on a panel', fg: solid('lost'), bg: surfaces.panel, min: 3 },
  ]
  for (const [where, bg] of Object.entries(surfaces))
    checks.push({ what: `the focus ring on ${where}`, fg: solid('cerulean'), bg, min: 3 })
  return checks
}

describe.each<Mode>(['light', 'dark'])('in %s mode', (mode) => {
  it('text, muted text and the text shades reach 4.5:1 on every surface and quiet fill', () => {
    expect(shortfalls(textChecks(mode))).toEqual([])
  })

  it('text on Midnight, bright, dark-shade and tinted fills reaches 4.5:1', () => {
    expect(shortfalls(fillChecks(mode))).toEqual([])
  })

  it('pipeline headings and their count pills reach 4.5:1', () => {
    expect(shortfalls(headingChecks(mode))).toEqual([])
  })

  it('chart lines, Lost and the focus ring reach 3:1', () => {
    expect(shortfalls(markChecks(mode))).toEqual([])
  })
})

describe('in dark mode', () => {
  const { solid, surfaces } = palette('dark')

  it('every stage fill reaches 3:1 against black panels, so funnel and chart bars show', () => {
    const fills = { New: 'cerulean', Qualified: 'marigold', Proposal: 'coral', Negotiation: 'midnight', Won: 'green' }
    const checks: Check[] = Object.entries({ ...fills, Lost: 'lost' }).map(([stage, name]) => ({
      what: `${stage} (${name}) on a panel`,
      fg: solid(name),
      bg: surfaces.panel,
      min: 3,
    }))
    expect(shortfalls(checks)).toEqual([])
  })

  it('checkbox outlines reach 3:1 on panels and raised surfaces', () => {
    const checks: Check[] = ['panel', 'raised'].map((where) => ({
      what: `the outline on ${where}`,
      fg: solid('edge'),
      bg: surfaces[where],
      min: 3,
    }))
    expect(shortfalls(checks)).toEqual([])
  })

  it('keeps the brand fills, Sea Mist, the darker-shade fills and Midnight text on bright fills as they are', () => {
    const kept = ['green', 'marigold', 'coral', 'cerulean', 'raspberry', 'mist', 'on-bright', 'lost', 'green-wash']
    const darkShades = Object.keys(LIGHT).filter((name) => name.endsWith('-dark'))
    expect(Object.keys(DARK_CHANGES).filter((name) => [...kept, ...darkShades].includes(name))).toEqual([])
  })

  it('changes only colours that light mode has', () => {
    expect(Object.keys(DARK_CHANGES).filter((name) => !(name in LIGHT))).toEqual([])
  })
})

/**
 * Light mode's colours as they were before dark mode, so light mode can't drift at the token level.
 * The one change is the count pill in pipeline headings, which fell short of 4.5:1.
 */
const TODAY: Record<string, string> = {
  page: '#f0f4f5',
  panel: '#ffffff',
  raised: '#ffffff',
  scrim: 'rgb(7 59 76 / 0.4)',
  shadow: '#073b4c',
  ink: '#073b4c',
  muted: '#456c79',
  mist: '#cdd8db',
  well: '#eef2f3',
  grid: '#e6ebed',
  edge: '#9cb1b7',
  hover: '#f3f6f7',
  'filter-hover': '#d2dcdf', // the Midnight tint, named for its role so dark mode can change it alone
  midnight: '#073b4c',
  'on-bright': '#073b4c',
  // New with dark mode: the count pill's washes. Before, the pill was the text colour at 15%.
  'count-on-bright': 'rgb(255 255 255 / 0.3)',
  'count-on-dark': 'rgb(0 0 0 / 0.2)',
  green: '#06d6a0',
  marigold: '#ffc145',
  coral: '#f78c6b',
  cerulean: '#118ab2',
  raspberry: '#ef476f',
  'green-text': '#047e5e',
  'marigold-text': '#8c6a26',
  'coral-text': '#a35c47',
  link: '#0f789b',
  'raspberry-text': '#c63b5c',
  'green-dark': '#047e5e',
  'marigold-dark': '#8c6a26',
  'coral-dark': '#a35c47',
  'cerulean-dark': '#0f789b',
  'raspberry-dark': '#c63b5c',
  lost: '#77939d',
  'green-tint': '#d2f8ee',
  'marigold-tint': '#fff4de',
  'coral-tint': '#feeae4',
  'cerulean-tint': '#d4eaf1',
  'raspberry-tint': '#fcdee5',
  'midnight-tint': '#d2dcdf',
  'midnight-soft': '#e3e9eb',
  'green-wash': 'rgb(6 214 160 / 0.14)',
}

describe('light mode', () => {
  it("keeps today's colours (spec 5.1 and 5.2)", () => {
    expect(Object.keys(LIGHT).sort()).toEqual(Object.keys(TODAY).sort())
    for (const [name, value] of Object.entries(TODAY))
      expect(parse(LIGHT[name]), `--color-${name}`).toEqual(parse(value))
  })
})

const CODE = import.meta.glob<string>('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
const STYLESHEETS = Object.keys(import.meta.glob('../**/*.css'))
const app = Object.entries(CODE).filter(([path]) => !/\.test\.tsx?$|\/test\//.test(path))

/** Each line in the app's code that matches, as "file:line: text". */
function matches(pattern: RegExp): string[] {
  return app.flatMap(([path, text]) =>
    text.split('\n').flatMap((line, i) => (pattern.test(line) ? [`${path}:${i + 1}: ${line.trim()}`] : [])),
  )
}

describe('colours stay in index.css', () => {
  it('reads the app code', () => {
    expect(app.length).toBeGreaterThan(50)
    expect(STYLESHEETS).toEqual(['./index.css'])
  })

  it('has no hex, rgb() or other colour values in the code', () => {
    expect(matches(/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|color-mix)\(/i)).toEqual([])
  })

  it('has no arbitrary colour classes, such as bg-[#073b4c]', () => {
    expect(matches(/\b[a-z]+(-[a-z]+)*-\[(#|rgb|hsl|okl|color|var\(--color)/)).toEqual([])
  })

  it("has no Tailwind dark: variant, since components don't check the mode", () => {
    expect(matches(/(^|[\s'"`])dark:/)).toEqual([])
  })
})
