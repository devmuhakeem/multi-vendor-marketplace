import { verifyPaystackSignature, verifyPaystackReference, settleVerifiedPayment } from "@/lib/payments";

export async function POST(request: Request) {
  const rawBody = await request.text();
  let signature: string | null = null;
  try { signature = request.headers.get("x-paystack-signature"); if (!verifyPaystackSignature(rawBody, signature)) return new Response("Invalid signature", { status: 401 }); }
  catch { return new Response("Webhook verification unavailable", { status: 503 }); }
  let event: { event?: string; data?: { reference?: string } };
  try { event = JSON.parse(rawBody); } catch { return new Response("Invalid payload", { status: 400 }); }
  if (event.event !== "charge.success" || !event.data?.reference) return Response.json({ received: true });
  try {
    const verified = await verifyPaystackReference(event.data.reference);
    await settleVerifiedPayment(event.data.reference, verified.amount, verified.currency);
    return Response.json({ received: true });
  } catch {
    return new Response("Payment could not be settled", { status: 400 });
  }
}
