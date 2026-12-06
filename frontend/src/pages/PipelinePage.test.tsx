import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter, useParams } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Board, Card, StageKey } from '../api/types.ts'
import { applyMove } from '../lib/pipeline.ts'
import { META, renderWithApi } from '../test/render.tsx'
import { PipelinePage } from './PipelinePage.tsx'

const STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
const stageInfo = (stage: StageKey) => META.stages.find((info) => info.key === stage)!

function card(id: number, name: string, stage: StageKey, value: number, more: Partial<Card> = {}): Card {
  const { open, probability } = stageInfo(stage)
  return {
    id,
    name,
    organization_id: 1,
    organization_name: 'Northwind Logistics',
    stage,
    value,
    probability,
    expected_revenue: open ? (value * probability) / 100 : null,
    close_date: '2027-01-10',
    late: false,
    days_late: 0,
    position: id,
    ...more,
  }
}

const CARDS = [
  card(1, 'Fleet tracking pilot', 'new', 12_000),
  card(2, 'Warehouse scanners', 'qualified', 40_000, { organization_name: 'Calder Manufacturing' }),
  card(3, 'Route planning', 'qualified', 20_000),
  card(4, 'Annual subscription, 40 seats', 'proposal', 48_000),
  card(5, 'Cold storage sensors', 'proposal', 30_000, { close_date: '2026-12-01', late: true, days_late: 4 }),
  card(6, 'Depot rollout', 'negotiation', 64_000),
  card(7, 'Dock doors', 'won', 32_000, { close_date: '2026-11-20' }),
]

const sum = (cards: Card[], figure: (card: Card) => number) => cards.reduce((total, c) => total + figure(c), 0)

/** The board the backend would send for these cards. */
function boardOf(cards: Card[]): Board {
  const columns = STAGES.map((stage) => {
    const own = cards.filter((c) => c.stage === stage)
    const { open, label } = stageInfo(stage)
    return {
      stage,
      label,
      open,
      count: own.length,
      value: sum(own, (c) => c.value),
      expected_revenue: open ? sum(own, (c) => c.expected_revenue ?? 0) : null,
      cards: own,
    }
  })
  const open = cards.filter((c) => stageInfo(c.stage).open)
  return {
    columns,
    totals: {
      count: open.length,
      value: sum(open, (c) => c.value),
      expected_revenue: sum(open, (c) => c.expected_revenue ?? 0),
    },
    closed_days: 90,
  }
}

function DealOpened() {
  return <h1>Deal {useParams().id}</h1>
}

type Save = { path: string; body: unknown }

/**
 * The pipeline page on /pipeline, with a fake backend. Each save of a move is recorded, and moves the
 * card on the backend's board unless `failSaves`. `holdSaves` keeps the saves waiting until `release()`.
 * `loads()` counts the times the board has been loaded.
 */
function renderPipeline({ failSaves = false, holdSaves = false } = {}) {
  let board = boardOf(CARDS)
  let loads = 0
  const router = createMemoryRouter(
    [
      { path: '/pipeline', element: <PipelinePage /> },
      { path: '/deals/:id', element: <DealOpened /> },
    ],
    { initialEntries: ['/pipeline'] },
  )
  const { fetchMock } = renderWithApi(<RouterProvider router={router} />, {
    '/pipeline': () => {
      loads += 1
      return board
    },
    '/meta': META,
  })

  const saves: Save[] = []
  let release = () => {}
  const held = holdSaves ? new Promise<void>((resolve) => (release = resolve)) : Promise.resolve()
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)
    if (!path.endsWith('/move')) return fetchMock(input)
    const body = JSON.parse(String(init?.body))
    saves.push({ path, body })
    await held
    if (failSaves) return new Response(JSON.stringify({ error: 'Something went wrong.' }), { status: 500 })
    const dealId = Number(path.split('/')[3])
    board = applyMove(board, { dealId, stage: body.stage, beforeDealId: body.before_deal_id }, META)
    return new Response(JSON.stringify(board.columns.flatMap((c) => c.cards).find((c) => c.id === dealId)))
  })
  return { saves, release: () => release(), loads: () => loads }
}

/** A card, found by the deal's name at the start of its text. */
async function findCard(name: string) {
  const cards = await screen.findAllByRole('button', { description: /To move a deal, press Space/ })
  const found = cards.find((element) => element.textContent?.startsWith(name))
  if (!found) throw new Error(`No card for ${name}`)
  return found
}

/** The deal names in a column, top to bottom. */
function namesIn(label: string) {
  const list = screen.getByRole('list', { name: `${label} deals` })
  return within(list)
    .queryAllByRole('listitem')
    .map((item) => CARDS.find((c) => item.textContent?.startsWith(c.name))?.name)
}

/** A column: its heading figures, Add deal button, cards and link. */
const column = (label: string) => screen.getByRole('region', { name: label })

/** What screen readers hear about the card being moved. */
const announcement = () => document.getElementById('pipeline-announcement')

describe('the pipeline page', () => {
  it('shows a loading board, then the totals of the open deals', async () => {
    renderPipeline()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()

    const totals = screen.getByLabelText('Open deals')
    await waitFor(() => expect(within(totals).queryAllByRole('definition')).toHaveLength(3))
    expect(
      within(totals)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual(['open deals', 'total value', 'expected revenue'])
    expect(
      within(totals)
        .getAllByRole('definition')
        .map((figure) => figure.textContent),
    ).toEqual(['6', '$214,000', '$103,200'])
    expect(screen.queryByRole('status', { name: 'Loading' })).not.toBeInTheDocument()
  })

  it('"Add deal" opens the form at New, and a column\'s "Add deal" opens it at that column\'s stage', async () => {
    const user = userEvent.setup()
    renderPipeline()

    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    let dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(dialog).getByLabelText('Stage')).toHaveValue('new')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // "Add deal at Proposal": jsdom leaves out the space before the words only screen readers get.
    await user.click(await screen.findByRole('button', { name: /^Add deal\s?at Proposal$/ }))
    dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(dialog).getByLabelText('Stage')).toHaveValue('proposal')
    expect(within(dialog).getByLabelText('Probability of close (%)')).toHaveValue('50')
  })
})

describe('the board', () => {
  it('heads each column with its count, value and expected revenue, and closed columns link to their deals', async () => {
    renderPipeline()
    await findCard('Annual subscription, 40 seats')

    expect(column('Proposal')).toHaveTextContent('2 deals')
    expect(column('Proposal')).toHaveTextContent('$78,000')
    expect(column('Proposal')).toHaveTextContent('Expected $39,000')
    expect(namesIn('Proposal')).toEqual(['Annual subscription, 40 seats', 'Cold storage sensors'])

    expect(column('Won')).toHaveTextContent('$32,000')
    expect(column('Won')).toHaveTextContent('Closed in the last 90 days')
    expect(column('Won')).not.toHaveTextContent('Expected')
    expect(screen.getByRole('link', { name: 'See all won deals' })).toHaveAttribute('href', '/deals?stage=won')
    expect(screen.getByRole('link', { name: 'See all lost deals' })).toHaveAttribute('href', '/deals?stage=lost')
    expect(namesIn('Lost')).toEqual([])
  })

  it("shows each deal's organization, value and close date, and the Late badge on a late one", async () => {
    renderPipeline()

    const scanners = await findCard('Warehouse scanners')
    expect(scanners).toHaveTextContent('Calder Manufacturing')
    expect(scanners).toHaveTextContent('$40,000')
    expect(scanners).toHaveTextContent('Closes Jan 10, 2027')
    expect(within(scanners).queryByText('Late')).not.toBeInTheDocument()

    const late = await findCard('Cold storage sensors')
    expect(within(late).getByText('Late')).toBeInTheDocument()
    expect(late).toHaveTextContent('4 days late')
    expect(late).toHaveTextContent('Closes Dec 1, 2026')

    expect(await findCard('Dock doors')).toHaveTextContent('Won Nov 20, 2026')
  })

  it('opens a deal when its card is clicked', async () => {
    const user = userEvent.setup()
    renderPipeline()
    await user.click(await findCard('Depot rollout'))
    expect(await screen.findByRole('heading', { name: 'Deal 6' })).toBeInTheDocument()
  })

  it('opens a deal when Enter is pressed on its card', async () => {
    const user = userEvent.setup()
    renderPipeline()
    ;(await findCard('Route planning')).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Deal 3' })).toBeInTheDocument()
  })
})

describe('moving a card with the keyboard', () => {
  it('Space picks it up, the arrows move it, Space drops it: the board changes at once and the move saves', async () => {
    const user = userEvent.setup()
    const { saves, release, loads } = renderPipeline({ holdSaves: true })
    const scanners = await findCard('Warehouse scanners')
    scanners.focus()

    await user.keyboard('[Space]')
    expect(announcement()).toHaveTextContent('Picked up Warehouse scanners. Qualified, position 1 of 2.')
    await user.keyboard('[ArrowRight]')
    expect(announcement()).toHaveTextContent('Proposal, position 1 of 3.')
    await user.keyboard('[ArrowDown][ArrowDown][ArrowUp]')
    expect(announcement()).toHaveTextContent('Proposal, position 2 of 3.')
    expect(namesIn('Proposal')).toEqual(['Annual subscription, 40 seats', 'Warehouse scanners', 'Cold storage sensors'])
    expect(await findCard('Warehouse scanners')).toHaveFocus()

    await user.keyboard('[Space]')
    expect(announcement()).toHaveTextContent('Dropped Warehouse scanners. Proposal, position 2 of 3.')
    await waitFor(() =>
      expect(saves).toEqual([{ path: '/api/deals/2/move', body: { stage: 'proposal', before_deal_id: 5 } }]),
    )

    // Before the save answers, the card has its new stage and every figure has changed.
    expect(namesIn('Qualified')).toEqual(['Route planning'])
    expect(column('Qualified')).toHaveTextContent('Expected $5,000')
    expect(column('Proposal')).toHaveTextContent('3 deals')
    expect(column('Proposal')).toHaveTextContent('$118,000')
    expect(column('Proposal')).toHaveTextContent('Expected $59,000')
    expect(screen.getByLabelText('Open deals')).toHaveTextContent('$113,200')
    expect(await findCard('Warehouse scanners')).toHaveFocus()

    // Once saved, the board is loaded again, and the card stays where it was dropped.
    release()
    await waitFor(() => expect(loads()).toBe(2))
    expect(namesIn('Proposal')).toEqual(['Annual subscription, 40 seats', 'Warehouse scanners', 'Cold storage sensors'])
    expect(screen.queryByText(/Couldn't move/)).not.toBeInTheDocument()
  })

  it('stops at the edges of the board, and dropping where it started saves nothing', async () => {
    const user = userEvent.setup()
    const { saves } = renderPipeline()
    ;(await findCard('Fleet tracking pilot')).focus()

    await user.keyboard('[Space]')
    expect(announcement()).toHaveTextContent('Picked up Fleet tracking pilot. New, position 1 of 1.')
    await user.keyboard('[ArrowLeft][ArrowUp][ArrowDown]')
    expect(announcement()).toHaveTextContent('Picked up Fleet tracking pilot. New, position 1 of 1.')
    // Enter opens a deal, but not while it's being moved.
    await user.keyboard('{Enter}')
    expect(namesIn('New')).toEqual(['Fleet tracking pilot'])

    await user.keyboard('[Space]')
    expect(announcement()).toHaveTextContent('Dropped Fleet tracking pilot. New, position 1 of 1.')
    expect(screen.queryByRole('heading', { name: /^Deal / })).not.toBeInTheDocument()
    expect(saves).toEqual([])
  })

  it('Escape cancels the move: the card goes back and nothing is saved', async () => {
    const user = userEvent.setup()
    const { saves } = renderPipeline()
    ;(await findCard('Depot rollout')).focus()

    await user.keyboard('[Space][ArrowLeft][ArrowDown]')
    expect(announcement()).toHaveTextContent('Proposal, position 2 of 3.')
    expect(namesIn('Negotiation')).toEqual([])

    await user.keyboard('[Escape]')
    expect(announcement()).toHaveTextContent('Move cancelled. Depot rollout is back in Negotiation, position 1 of 1.')
    expect(namesIn('Negotiation')).toEqual(['Depot rollout'])
    expect(namesIn('Proposal')).toEqual(['Annual subscription, 40 seats', 'Cold storage sensors'])
    expect(saves).toEqual([])
  })

  it('when the save fails, the card goes back and a message says so', async () => {
    const user = userEvent.setup()
    const { saves } = renderPipeline({ failSaves: true })
    ;(await findCard('Warehouse scanners')).focus()

    await user.keyboard('[Space][ArrowRight][Space]')
    expect(await screen.findByText("Couldn't move Warehouse scanners. It's back where it was.")).toBeInTheDocument()
    expect(saves).toHaveLength(1)
    expect(namesIn('Qualified')).toEqual(['Warehouse scanners', 'Route planning'])
    expect(namesIn('Proposal')).toEqual(['Annual subscription, 40 seats', 'Cold storage sensors'])
    expect(column('Qualified')).toHaveTextContent('2 deals')
    expect(screen.getByLabelText('Open deals')).toHaveTextContent('$103,200')
  })
})

type Point = { x: number; y: number }

/** The fixed-position box an element is in, such as dnd-kit's dragged copy of a card. */
function fixedBox(element: HTMLElement | null): HTMLElement | null {
  if (!element || element.style.position === 'fixed') return element
  return fixedBox(element.parentElement)
}

/**
 * jsdom lays nothing out, so dnd-kit would find every column and card at 0,0. This puts the columns
 * side by side, 200px apart, each column's cards one below another, 120px apart, and the dragged copy
 * of a card where its fixed position puts it.
 */
function layOutBoard() {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const fixed = fixedBox(this)
    if (fixed) {
      const { left, top, width, height } = fixed.style
      return DOMRect.fromRect({
        x: parseFloat(left),
        y: parseFloat(top),
        width: parseFloat(width),
        height: parseFloat(height),
      })
    }
    const section = this.closest('section')
    if (!section) return DOMRect.fromRect()
    const left = Array.from(document.querySelectorAll('section')).indexOf(section) * 200
    if (this === section) return DOMRect.fromRect({ x: left, y: 0, width: 180, height: 1000 })
    if (this.tagName !== 'LI') return DOMRect.fromRect()
    const index = Array.from(this.parentElement!.children).indexOf(this)
    return DOMRect.fromRect({ x: left, y: 100 + index * 120, width: 180, height: 110 })
  })
}

const boxOf = (card: HTMLElement) => card.closest('li')!.getBoundingClientRect()

/** Drags a card with the pointer from its middle through each point, and lets go at the last. */
async function drag(card: HTMLElement, ...path: Point[]) {
  const box = boxOf(card)
  const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  const end = path.at(-1)!
  const pointer = ({ x, y }: Point) => ({ isPrimary: true, button: 0, clientX: x, clientY: y })
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)))

  fireEvent.pointerDown(card, pointer(from))
  // Far enough to start the drag, then on, and once more after the board has made room for the card.
  for (const point of [{ x: from.x, y: from.y + 12 }, ...path, { x: end.x + 1, y: end.y }]) {
    fireEvent.pointerMove(document, pointer(point))
    await settle()
  }
  fireEvent.pointerUp(document, pointer({ x: end.x + 1, y: end.y }))
  await settle()
}

/** A point over a card: in its top or bottom part. */
async function over(name: string, part: 'top' | 'bottom'): Promise<Point> {
  const box = boxOf(await findCard(name))
  return { x: box.left + box.width / 2, y: box.top + box.height * (part === 'top' ? 0.2 : 0.85) }
}

/** A point in a column, below its cards. */
function inColumn(label: string): Point {
  const box = column(label).getBoundingClientRect()
  return { x: box.left + box.width / 2, y: 900 }
}

describe('moving a card with the pointer', () => {
  let layout: ReturnType<typeof layOutBoard>
  beforeEach(() => {
    layout = layOutBoard()
  })
  afterEach(() => layout.mockRestore())

  it('dropped on the top of a card in another column, it goes above that card, with the new stage', async () => {
    const { saves } = renderPipeline()
    await drag(await findCard('Warehouse scanners'), await over('Depot rollout', 'top'))

    expect(namesIn('Negotiation')).toEqual(['Warehouse scanners', 'Depot rollout'])
    expect(namesIn('Qualified')).toEqual(['Route planning'])
    expect(announcement()).toHaveTextContent('Dropped Warehouse scanners. Negotiation, position 1 of 2.')
    await waitFor(() =>
      expect(saves).toEqual([{ path: '/api/deals/2/move', body: { stage: 'negotiation', before_deal_id: 6 } }]),
    )
  })

  it('dropped in an empty column, it goes there, and moving to Lost closes it today', async () => {
    const { saves } = renderPipeline()
    await drag(await findCard('Route planning'), inColumn('Lost'))

    expect(namesIn('Lost')).toEqual(['Route planning'])
    expect(await findCard('Route planning')).toHaveTextContent('Lost Dec 5, 2026')
    await waitFor(() =>
      expect(saves).toEqual([{ path: '/api/deals/3/move', body: { stage: 'lost', before_deal_id: null } }]),
    )
  })

  it('dragged lower or higher in its column, it takes the place of the card it is dropped on', async () => {
    const { saves, loads } = renderPipeline()
    await drag(await findCard('Annual subscription, 40 seats'), await over('Cold storage sensors', 'bottom'))
    expect(namesIn('Proposal')).toEqual(['Cold storage sensors', 'Annual subscription, 40 seats'])
    // The board is loaded again once the move has saved.
    await waitFor(() => expect(loads()).toBe(2))

    await drag(await findCard('Route planning'), await over('Warehouse scanners', 'top'))
    expect(namesIn('Qualified')).toEqual(['Route planning', 'Warehouse scanners'])
    await waitFor(() =>
      expect(saves).toEqual([
        { path: '/api/deals/4/move', body: { stage: 'proposal', before_deal_id: null } },
        { path: '/api/deals/3/move', body: { stage: 'qualified', before_deal_id: 2 } },
      ]),
    )
  })

  it('let go in the gap between two columns, it stays where it last was', async () => {
    const { saves } = renderPipeline()
    const depot = await over('Depot rollout', 'top')
    const gap = { x: depot.x + 100, y: depot.y } // past Negotiation's right edge, short of Won
    await drag(await findCard('Warehouse scanners'), depot, gap)

    expect(namesIn('Negotiation')).toEqual(['Warehouse scanners', 'Depot rollout'])
    await waitFor(() =>
      expect(saves).toEqual([{ path: '/api/deals/2/move', body: { stage: 'negotiation', before_deal_id: 6 } }]),
    )
  })
})
