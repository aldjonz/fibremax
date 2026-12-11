import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api/index.ts'
import type { DraftItem, FoodMatch, Meal, Scan, ScanMethod } from '../lib/types.ts'

/** Everything this person has logged, newest first. */
export const useMeals = () => useQuery({ queryKey: ['meals'], queryFn: () => api.listMeals() })

export function useAddMeal() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ items, method }: { items: DraftItem[]; method: ScanMethod }) => api.addMeal(items, method),
    // Straight into the cache, so the main screen has the new total as it opens.
    onSuccess: async (meal) => {
      await client.cancelQueries({ queryKey: ['meals'] })
      if (client.getQueryData<Meal[]>(['meals'])) {
        client.setQueryData<Meal[]>(['meals'], (meals = []) => [meal, ...meals])
      } else {
        await client.fetchQuery({ queryKey: ['meals'], queryFn: () => api.listMeals() })
      }
    },
  })
}

export function useRemoveMeal() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.removeMeal(id),
    onSuccess: async (_result, id) => {
      await client.cancelQueries({ queryKey: ['meals'] })
      client.setQueryData<Meal[]>(['meals'], (meals) => meals?.filter((meal) => meal.id !== id))
    },
  })
}

// ---- The research path (hidden for now, except useResearch) ----

export const useStats = () => useQuery({ queryKey: ['stats'], queryFn: () => api.getStats() })

export const useScans = () => useQuery({ queryKey: ['scans'], queryFn: () => api.listScans() })

export const useScan = (id: string) => useQuery({ queryKey: ['scan', id], queryFn: () => api.getScan(id) })

export const useResearch = (foodName: string | undefined) =>
  useQuery({
    queryKey: ['research', foodName],
    queryFn: () => api.getResearch(foodName!),
    enabled: Boolean(foodName),
    staleTime: Infinity,
  })

export const useFoodSearch = (query: string) =>
  useQuery({
    queryKey: ['foods', query.trim().toLowerCase()],
    queryFn: () => api.searchFoods(query),
    placeholderData: (previous) => previous,
  })

/** After any new scan: cache it and refresh the shared history and lifetime score. */
function useOnScanned() {
  const client = useQueryClient()
  return (scan: Scan) => {
    client.setQueryData(['scan', scan.id], scan)
    client.invalidateQueries({ queryKey: ['scans'] })
    client.invalidateQueries({ queryKey: ['stats'] })
  }
}

export function useScanBarcode() {
  const onScanned = useOnScanned()
  return useMutation({
    mutationFn: (code: string) => api.scanBarcode(code),
    onSuccess: (result) => {
      if (result.status === 'found') onScanned(result.scan)
    },
  })
}

export function useRecordFood() {
  const onScanned = useOnScanned()
  return useMutation({
    mutationFn: ({ food, method }: { food: FoodMatch; method: 'photo' | 'typed' }) => api.recordFood(food, method),
    onSuccess: onScanned,
  })
}
