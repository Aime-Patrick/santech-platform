import { useMutation, useQueryClient } from "@tanstack/react-query";
import { markNotificationRead } from "../api/mark-notification-read";
import { notificationKeys } from "../query-keys";
import type { NotificationsResponse } from "../types";

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (_, notificationId) => {
      queryClient.setQueryData<NotificationsResponse>(notificationKeys.list(), (current) => {
        if (!current) return current;
        const notification = current.data.find((item) => item.id === notificationId);
        if (!notification || notification.readAt) return current;
        return {
          ...current,
          unreadCount: Math.max(0, current.unreadCount - 1),
          data: current.data.map((item) => item.id === notificationId
            ? { ...item, readAt: new Date().toISOString() }
            : item),
        };
      });
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
