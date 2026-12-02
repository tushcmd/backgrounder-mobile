import { useCallback, useState } from "react"

/** Spinner state for user-initiated pulls only, so background refetches don't flash the control. */
export function usePullRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void refresh().finally(() => setRefreshing(false))
  }, [refresh])
  return { refreshing, onRefresh }
}
