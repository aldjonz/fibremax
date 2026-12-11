import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router'
import { Splash } from './components/Splash.tsx'
import { TabScreens } from './components/TabBar.tsx'
import { directionForPath, setZoomDirection } from './lib/transitions.ts'
import { HistoryPage } from './pages/HistoryPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { IngredientPage } from './pages/IngredientPage.tsx'
import { LeaderboardPage } from './pages/LeaderboardPage.tsx'
import { LogPage } from './pages/LogPage.tsx'
import { MealPage } from './pages/MealPage.tsx'
import { ResearchPage } from './pages/ResearchPage.tsx'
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
      if (link && link.origin === location.origin) setZoomDirection(directionForPath(link.pathname, location.pathname))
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
      {
        element: <TabScreens />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/history', element: <HistoryPage /> },
        ],
      },
      // The camera pulls in the barcode decoder, so it loads on demand.
      { path: '/scan', lazy: () => import('./pages/CameraPage.tsx').then((m) => ({ Component: m.CameraPage })) },
      { path: '/log', element: <LogPage /> },
      { path: '/meal/:id', element: <MealPage /> },
      { path: '/meal/:id/food/:index', element: <IngredientPage /> },
      { path: '/leaderboard', element: <LeaderboardPage /> },
      // The research path: scan one food, get its score and the research on it. Hidden for now:
      // it all works, but nothing in the app links to it.
      { path: '/research', element: <ResearchPage /> },
      { path: '/research/scan', lazy: () => import('./pages/CameraPage.tsx').then((m) => ({ Component: m.ResearchCameraPage })) },
      { path: '/result/:id', element: <ResultPage /> },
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
