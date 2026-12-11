// EXPORTS: INotification, fetchUnreadCount, fetchNotifications, markAllNotificationsRead, markNotificationRead
//
// 站内提醒数据层：所有数据来自服务端 SQLite，前端只做轮询与展示，不做本地镜像。

import { apiGet, apiPost } from '@/lib/api';

export interface INotification {
  id: string;
  type: 'reply' | 'like';
  actorName: string;
  postId: string;
  excerpt: string;
  read: boolean;
  at: number;
}

/** 拉取未读条数，供铃铛角标轮询使用。 */
export async function fetchUnreadCount(): Promise<number> {
  const data = await apiGet<{ unread: number }>('/notifications/unread');
  return data.unread ?? 0;
}

/** 拉取最近 50 条提醒。 */
export async function fetchNotifications(): Promise<INotification[]> {
  const data = await apiGet<{ notifications: INotification[] }>('/notifications');
  return data.notifications ?? [];
}

/** 全部标记为已读。 */
export async function markAllNotificationsRead(): Promise<void> {
  await apiPost('/notifications/read');
}

/** 单条标为已读，返回剩余未读数。点开某条提醒时调用。 */
export async function markNotificationRead(id: string): Promise<number> {
  const data = await apiPost<{ unread: number }>(
    `/notifications/${encodeURIComponent(id)}/read`,
  );
  return data.unread ?? 0;
}

