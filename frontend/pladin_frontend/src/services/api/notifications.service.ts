import { AcademicNotification } from '@/types/notification';
import { mockNotifications } from '@/mocks/notifications';

let notificationsStore: AcademicNotification[] = [...mockNotifications];

export const notificationsService = {
  async getAll(): Promise<AcademicNotification[]> {
    return Promise.resolve([...notificationsStore]);
  },

  async markAsRead(id: string): Promise<void> {
    notificationsStore = notificationsStore.map(n =>
      n.id === id ? { ...n, read: true } : n
    );
    return Promise.resolve();
  },

  async markAllAsRead(): Promise<void> {
    notificationsStore = notificationsStore.map(n => ({ ...n, read: true }));
    return Promise.resolve();
  },

  async getUnreadCount(): Promise<number> {
    return Promise.resolve(notificationsStore.filter(n => !n.read).length);
  },
};
