import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

export function loadAdminNotifications(email, limit) {
  return base44.entities.Notification.filter({
    $or: [{ user_email: email }, { user_email: null }, { user_email: { $exists: false } }],
  }, '-created_at', limit);
}

export default function useNotificationDismissal() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ['dismiss-admin-notifications'],
    mutationFn: async payload => {
      const { data } = await base44.functions.invoke('dismissAdminNotifications', payload);
      return data;
    },
    onSuccess: (_, { all }) => toast.success(all ? 'Dismissed all notifications' : 'Notification dismissed'),
    onError: error => toast.error(error.response?.data?.error || 'Could not dismiss notifications. Try again.'),
    onSettled: () => Promise.all(['notifications', 'admin-notifications-panel'].map(key =>
      client.invalidateQueries({ queryKey: [key] }),
    )),
  });
}