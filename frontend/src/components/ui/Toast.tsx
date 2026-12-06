import { Toast as RadixToast } from 'radix-ui'
import { X } from 'lucide-react'
import { type ReactNode, createContext, use, useCallback, useState } from 'react'

type Tone = 'plain' | 'error'
type Item = { id: number; message: string; tone: Tone }
type Show = (message: string, tone?: Tone) => void

const ToastContext = createContext<Show>(() => {})
let nextId = 1

/** Short messages after saving and deleting, such as "Deal saved". */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const show = useCallback<Show>((message, tone = 'plain') => {
    setItems((current) => [...current, { id: nextId++, message, tone }])
  }, [])

  return (
    <ToastContext value={show}>
      <RadixToast.Provider duration={4000} swipeDirection="right" label="Notifications">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            type={item.tone === 'error' ? 'foreground' : 'background'}
            onOpenChange={(open) => {
              if (!open) setItems((current) => current.filter((other) => other.id !== item.id))
            }}
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 font-medium ${
              item.tone === 'error' ? 'bg-raspberry-dark text-white' : 'bg-midnight text-white'
            }`}
          >
            <RadixToast.Description>{item.message}</RadixToast.Description>
            <RadixToast.Close
              aria-label="Dismiss"
              className="inline-grid size-6 place-items-center rounded-full hover:bg-white/15"
            >
              <X size={14} aria-hidden="true" />
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed right-6 bottom-6 z-[70] flex w-96 max-w-[calc(100vw-48px)] flex-col gap-2 outline-none" />
      </RadixToast.Provider>
    </ToastContext>
  )
}

export function useToast(): Show {
  return use(ToastContext)
}
