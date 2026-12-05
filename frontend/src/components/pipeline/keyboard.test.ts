import { describe, expect, it } from 'vitest'
import type { Items } from '../../lib/pipeline.ts'
import { say } from './announcements.ts'
import { keyboardMove } from './keyboard.ts'

const ITEMS: Items = { new: [1, 2], qualified: [3], proposal: [4, 5, 6], negotiation: [], won: [7], lost: [] }

describe('keyboardMove', () => {
  it('moves up and down within a column', () => {
    expect(keyboardMove(ITEMS, 5, 'ArrowUp')?.proposal).toEqual([5, 4, 6])
    expect(keyboardMove(ITEMS, 5, 'ArrowDown')?.proposal).toEqual([4, 6, 5])
  })

  it('stops at the top and bottom of a column', () => {
    expect(keyboardMove(ITEMS, 4, 'ArrowUp')).toBeNull()
    expect(keyboardMove(ITEMS, 6, 'ArrowDown')).toBeNull()
  })

  it('moves to the same row in the next column, or its end', () => {
    const right = keyboardMove(ITEMS, 6, 'ArrowRight')!
    expect(right.proposal).toEqual([4, 5])
    expect(right.negotiation).toEqual([6])
    const left = keyboardMove(ITEMS, 5, 'ArrowLeft')!
    expect(left.qualified).toEqual([3, 5])
    expect(keyboardMove(ITEMS, 2, 'ArrowRight')!.qualified).toEqual([3, 2])
    expect(keyboardMove(ITEMS, 1, 'ArrowRight')!.qualified).toEqual([1, 3])
  })

  it('stops at the first and last columns', () => {
    expect(keyboardMove(ITEMS, 1, 'ArrowLeft')).toBeNull()
    expect(keyboardMove({ ...ITEMS, lost: [8] }, 8, 'ArrowRight')).toBeNull()
  })
})

it('says where the card is', () => {
  expect(say.pickedUp('Annual subscription, 40 seats', ITEMS, 6)).toBe(
    'Picked up Annual subscription, 40 seats. Proposal, position 3 of 3.',
  )
  expect(say.moved(keyboardMove(ITEMS, 6, 'ArrowRight')!, 6)).toBe('Negotiation, position 1 of 1.')
  expect(say.cancelled('Pilot', ITEMS, 1)).toBe('Move cancelled. Pilot is back in New, position 1 of 2.')
})
