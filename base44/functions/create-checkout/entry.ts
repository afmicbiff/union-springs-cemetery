// Base44 Payments checkout — base44/functions/create-checkout/entry.ts
//
// Provided by the platform. Edit only the two regions marked `// ===== APP-SPECIFIC =====`: resolve,
// SERVER-SIDE, what the buyer is purchasing and its price (NEVER take an amount from the browser), and
// save the pending purchase record for `checkout.checkout_id` once the checkout exists.
// PUBLIC by design: storefront buyers often have no account, so never 401 here.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }
  const base44 = createClientFromRequest(req);
  const body = await req.json().catch(() => ({}));

  // ===== APP-SPECIFIC =====
  const { donationsEnabled } = await import('../../shared/donationSettings.ts');
  if (!donationsEnabled) return Response.json({ error: 'Online donations are not available yet' }, { status: 403 });
  const prices = new Map([['gift-50', 5000], ['gift-100', 10000], ['gift-200', 20000], ['gift-400', 40000], ['gift-600', 60000], ['gift-800', 80000], ['gift-1000', 100000]]);
  const productId = body?.productId;
  // Each custom gift tier represents a fixed number of US cents. The server fixes the unit, currency, minimum and quantity.
  const customTier = typeof productId === 'string' ? /^gift-custom-([1-9]\d{0,15})$/.exec(productId) : null;
  const amount = customTier ? Number(customTier[1]) : prices.get(productId);
  const plot = body?.plotNumbers ?? '';
  const donor = body?.donorName;
  const honoree = body?.honoreeName ?? '';
  const validText = (value, max) => typeof value === 'string' && value.length <= max && !/[\x00-\x1F\x7F]/.test(value);
  if (!Number.isSafeInteger(amount) || amount < 50 || !validText(plot, 160) || !validText(donor, 120) || !donor.trim() || !validText(honoree, 120)) {
    return Response.json({ error: 'Enter a donor name, an amount of at least $0.50, and valid dedication details.' }, { status: 400 });
  }
  const plotNumbers = plot.trim();
  const receiptCode = crypto.randomUUID();
  const items = [{ name: plotNumbers ? `Grave preservation donation (plot ${plotNumbers})` : 'Cemetery care and grave preservation donation', amount, quantity: 1 }];
  const success_path = `/DonationConfirmation?receipt=${receiptCode}`;
  // ===== END APP-SPECIFIC =====

  try {
    const checkout = await base44.asServiceRole.payments.createCheckout({ items, success_path });

    // ===== APP-SPECIFIC =====
    await base44.asServiceRole.entities.Donation.create({
      checkout_id: checkout.checkout_id, receipt_code: receiptCode, amount_cents: amount,
      plot_numbers: plotNumbers, donor_name: donor.trim(), honoree_name: honoree.trim(), status: 'pending', receipt_status: 'pending',
    });
    // ===== END APP-SPECIFIC =====

    return Response.json({ redirectUrl: checkout.redirect_url });
  } catch (err) {
    console.error("create-checkout: createCheckout failed", productId, err);
    return Response.json({ error: "Could not start checkout" }, { status: 502 });
  }
});