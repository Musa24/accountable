import '@fontsource-variable/instrument-sans'
import '@fontsource/instrument-serif'
import '@fontsource-variable/jetbrains-mono'
// styles/index.css is linked from index.html, so it applies before this script runs.

import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { ToastProvider } from './components/ui/Toast.tsx'
import { TooltipLayer, TooltipProvider } from './components/ui/Tooltip.tsx'
import { makeQueryClient } from './queryClient.ts'
import { makeRouter } from './routes.tsx'

const queryClient = makeQueryClient()
const router = makeRouter()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
        <TooltipLayer />
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>,
)
