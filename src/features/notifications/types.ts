export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  resourceType: string | null;
  resourceId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationsResponse = {
  data: NotificationItem[];
  unreadCount: number;
};
