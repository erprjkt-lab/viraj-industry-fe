import { useQuery } from '@tanstack/react-query'
import { listCities } from '@/api/world'

export function useCities(stateId?: string | null) {
  const numericStateId = stateId ? Number(stateId) : undefined
  const { data, isLoading } = useQuery({
    queryKey: ['world', 'cities', numericStateId],
    queryFn: () => listCities(numericStateId as number),
    enabled: numericStateId !== undefined,
    staleTime: Infinity,
    // The world data repeats some names within a state (Gujarat lists Amod and
    // Nadiad twice). Every form keys its options by name — that is what it
    // saves — and duplicate option values break antd's virtual list, which then
    // paints one name over every row. Keep one entry per name.
    select: response => [...new Map(response.data.map(city => [city.name, city])).values()],
  })
  return { data: data ?? [], isLoading }
}
