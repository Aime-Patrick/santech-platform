import { useQuery } from "@tanstack/react-query";
import { getNotifications } from "../api/get-notifications";
import { notificationKeys } from "../query-keys";

export function useNotifications(enabled: boolean) {
  return useQuery({
    queryKey: notificationKeys.list(),
    queryFn: getNotifications,
    enabled,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}
