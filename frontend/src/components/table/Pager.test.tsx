import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pager, pageNumbers } from './Pager.tsx'

describe('pageNumbers', () => {
  it('shows a single page on its own', () => {
    expect(pageNumbers(1, 1)).toEqual([1])
  })

  it('shows every page when there are only a few', () => {
    expect(pageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('shows the first, the last, and two either side of the current page, with gaps between', () => {
    expect(pageNumbers(10, 20)).toEqual([1, 'gap', 8, 9, 10, 11, 12, 'gap', 20])
  })

  it('shows the page number in place of a gap that would hide just one page', () => {
    expect(pageNumbers(5, 20)).toEqual([1, 2, 3, 4, 5, 6, 7, 'gap', 20])
  })

  it('keeps the numbers inside the pages there are, at either end', () => {
    expect(pageNumbers(1, 20)).toEqual([1, 2, 3, 'gap', 20])
    expect(pageNumbers(20, 20)).toEqual([1, 'gap', 18, 19, 20])
  })
})

function renderPager(page: number, total: number, pageSize = 25) {
  const onPage = vi.fn()
  const onPageSize = vi.fn()
  render(<Pager noun="Deals" page={page} pageSize={pageSize} total={total} onPage={onPage} onPageSize={onPageSize} />)
  return { onPage, onPageSize, user: userEvent.setup() }
}

const pages = () => within(screen.getByRole('navigation', { name: 'Deals pages' }))
const previous = () => pages().getByRole('button', { name: 'Previous' })
const next = () => pages().getByRole('button', { name: 'Next' })

it('says which rows are showing out of how many', () => {
  renderPager(1, 312)
  expect(screen.getByText('1–25 of 312')).toBeInTheDocument()
})

it('counts the rows on a later page, with the thousands separated', () => {
  renderPager(2, 1312, 100)
  expect(screen.getByText('101–200 of 1,312')).toBeInTheDocument()
})

it('stops the count at the last row on the last page', () => {
  renderPager(13, 312)
  expect(screen.getByText('301–312 of 312')).toBeInTheDocument()
})

it('marks the current page and moves to another when its number is clicked', async () => {
  const { onPage, user } = renderPager(2, 312)
  expect(pages().getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
  expect(pages().getByRole('button', { name: 'Page 3' })).not.toHaveAttribute('aria-current')

  await user.click(pages().getByRole('button', { name: 'Page 13' }))
  expect(onPage).toHaveBeenCalledWith(13)
})

it('turns off Previous on the first page and moves on with Next', async () => {
  const { onPage, user } = renderPager(1, 312)
  expect(previous()).toBeDisabled()
  expect(next()).toBeEnabled()

  await user.click(next())
  expect(onPage).toHaveBeenCalledWith(2)
})

it('turns off Next on the last page and moves back with Previous', async () => {
  const { onPage, user } = renderPager(13, 312)
  expect(next()).toBeDisabled()
  expect(previous()).toBeEnabled()

  await user.click(previous())
  expect(onPage).toHaveBeenCalledWith(12)
})

it('turns off Previous and Next when everything fits on one page', () => {
  renderPager(1, 7)
  expect(previous()).toBeDisabled()
  expect(next()).toBeDisabled()
  expect(pages().getAllByRole('button', { name: /^Page/ })).toHaveLength(1)
})

it('shows no rows out of none when the list is empty', () => {
  renderPager(1, 0)
  expect(screen.getByText('0–0 of 0')).toBeInTheDocument()
  expect(next()).toBeDisabled()
})

it('offers 25, 50 and 100 rows a page and changes to the one chosen', async () => {
  const { onPageSize, user } = renderPager(1, 312)
  const size = screen.getByLabelText('Rows a page')
  expect(size).toHaveValue('25')
  expect(
    within(size)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['25', '50', '100'])

  await user.selectOptions(size, '50')
  expect(onPageSize).toHaveBeenCalledWith(50)
})
