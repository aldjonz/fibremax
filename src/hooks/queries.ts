import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api/index.ts'
import type { FoodMatch, Scan } from '../lib/types.ts'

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
