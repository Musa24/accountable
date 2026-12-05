import { number } from '../../lib/format.ts'

/** "48 deals", with the number in the mono font and the word in the body font, as in mockup C. */
export function Count({ n, one, many = one + 's' }: { n: number; one: string; many?: string }) {
  return (
    <>
      <span className="num">{number(n)}</span> {n === 1 ? one : many}
    </>
  )
}
