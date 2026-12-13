import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(error => error.status === 401 ? null : Promise.reject(error));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    const payload = await req.json().catch(() => null);
    const { reservationId, plotId, plotNumber } = payload || {};

    let resv = null;

    if (reservationId) {
      const resvs = await base44.asServiceRole.entities.NewPlotReservation.filter({ id: reservationId });
      resv = resvs?.[0] || null;
    } else {
      let targetPlotId = plotId || null;
      if (!targetPlotId && plotNumber) {
        const plots = await base44.asServiceRole.entities.NewPlot.filter({ plot_number: String(plotNumber) });
        targetPlotId = plots?.[0]?.id || null;
      }
      if (targetPlotId) {
        const resvs = await base44.asServiceRole.entities.NewPlotReservation.filter({ new_plot_id: targetPlotId }, '-created_date', 1);
        resv = resvs?.[0] || null;
      }
    }

    if (!resv) {
      return Response.json({ success: false, error: 'Reservation not found (provide reservationId, plotId, or plotNumber)' });
    }

    // Require requester_email present
    const to = (resv.requester_email || '').trim();
    if (!to) {
      return Response.json({ success: false, error: 'Reservation has no requester_email' });
    }

    const [plot] = resv.new_plot_id ? await base44.asServiceRole.entities.NewPlot.filter({ id: resv.new_plot_id }) : [];
    const { data } = await base44.functions.invoke('sendEmail', {
      to,
      template_key: 'reservation_ack',
      variables: {
        requester_name: resv.requester_name?.trim() || 'there',
        plot_number: plot?.plot_number || 'requested',
        section: plot?.section || 'not listed',
      },
    });
    if (data?.success !== true) return Response.json({ success: false, error: 'The acknowledgment could not be confirmed.' });
    return Response.json({ success: true, provider: 'sendgrid' });
  } catch (error) {
    console.error('Reservation acknowledgment could not be confirmed:', error.status ?? error.name);
    return Response.json({ success: false, error: error.response?.data?.error || 'The acknowledgment could not be confirmed.' });
  }
}