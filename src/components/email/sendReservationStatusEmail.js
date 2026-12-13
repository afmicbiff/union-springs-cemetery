import { base44 } from '@/api/base44Client';

export default async function sendReservationStatusEmail(reservation, plot, status, reason) {
  if (!reservation.requester_email) return;
  const { data } = await base44.functions.invoke('sendEmail', {
    to: reservation.requester_email,
    template_key: status === 'confirmed' ? 'reservation_confirmed' : 'reservation_rejected',
    variables: {
      requester_name: reservation.requester_name?.trim() || 'there',
      plot_number: plot.plot_number || 'requested',
      section: plot.section || 'not listed',
      donation_amount: reservation.donation_amount || '',
      rejection_reason: reason?.trim() || 'No reason provided',
    },
  });
  if (data?.success !== true) throw new Error('Reservation email was not accepted.');
}