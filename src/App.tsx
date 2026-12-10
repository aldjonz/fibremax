import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, ScrollRestoration } from 'react-router'
import { Splash } from './components/Splash.tsx'
import { directionForPath, setZoomDirection } from './lib/transitions.ts'
import { HomePage } from './pages/HomePage.tsx'
import { ResultPage } from './pages/ResultPage.tsx'
import styles from './App.module.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

/** Mobile-only shell: one phone-width column, centred on larger screens. */
function Shell() {
  // Any in-app link: going to the main screen zooms out, anywhere else zooms in.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
      if (link && link.origin === location.origin) setZoomDirection(directionForPath(link.pathname))
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  return (
    <div className={styles.shell}>
      <main className={styles.app}>
        <Outlet />
      </main>
      <ScrollRestoration />
      <Splash />
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <HomePage /> },
      // The camera pulls in the barcode decoder, so it loads on demand.
      { path: '/scan', lazy: () => import('./pages/CameraPage.tsx').then((m) => ({ Component: m.CameraPage })) },
      { path: '/result/:id', element: <ResultPage /> },
      // History now lives on the main screen; keep old links working.
      { path: '/history', element: <Navigate to="/" replace /> },
      { path: '/styleguide', lazy: () => import('./pages/StyleGuidePage.tsx').then((m) => ({ Component: m.StyleGuidePage })) },
    ],
  },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
