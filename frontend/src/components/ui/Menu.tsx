import { DropdownMenu } from 'radix-ui'
import type { ReactElement, ReactNode } from 'react'

export type MenuItem = { key: string; label: ReactNode; onSelect: () => void; disabled?: boolean; current?: boolean }

/** A dropdown menu that works with the arrow keys, Enter and Escape. */
export function Menu({ trigger, items, label }: { trigger: ReactElement; items: MenuItem[]; label?: string }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          aria-label={label}
          className="z-50 min-w-48 rounded-2xl bg-panel p-1.5 shadow-[0_8px_30px_rgb(7_59_76/0.16)]"
        >
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.key}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 outline-none select-none data-[disabled]:cursor-default data-[disabled]:text-muted data-[highlighted]:bg-well"
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
