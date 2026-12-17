import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { initializePaystackPayment } from "@/lib/payments";

const schema = z.object({ orderId: z.string().min(1) });
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in before paying for an order." }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: "A valid order ID is required." }, { status: 400 });
  const order = await prisma.order.findFirst({ where: { id: parsed.data.orderId, userId: user.id }, select: { id: true, total: true, paymentStatus: true, orderNumber: true } });
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  if (order.paymentStatus === "PAID") return Response.json({ error: "This order has already been paid." }, { status: 409 });
  if (order.total < 1) return Response.json({ error: "Order total must be greater than zero." }, { status: 400 });
  const reference = "MKPAY-" + randomBytes(12).toString("hex");
  try {
    const existing = await prisma.payment.findUnique({ where: { orderId: order.id } });
    if (existing?.status === "PAID") return Response.json({ error: "This order has already been paid." }, { status: 409 });
    if (existing?.status === "PENDING" && existing.authorizationUrl) return Response.json({ authorizationUrl: existing.authorizationUrl, reference: existing.reference });
    if (existing?.status === "PENDING") return Response.json({ error: "Payment setup is already in progress. Please retry in a moment." }, { status: 409 });
    const payment = existing
      ? await prisma.payment.update({ where: { id: existing.id }, data: { reference, status: "PENDING", amountKobo: order.total * 100, currency: "NGN", authorizationUrl: null, accessCode: null, paidAt: null } })
      : await prisma.payment.create({ data: { userId: user.id, orderId: order.id, kind: "ORDER", provider: "PAYSTACK", reference, amountKobo: order.total * 100, currency: "NGN" } });
    const appUrl = process.env.APP_URL || new URL(request.url).origin;
    const initialized = await initializePaystackPayment({ email: user.email, amountNaira: order.total, reference, callbackUrl: `${appUrl}/payment/callback`, metadata: { kind: "ORDER", orderId: order.id, orderNumber: order.orderNumber, paymentId: payment.id } });
    await prisma.payment.update({ where: { id: payment.id }, data: { authorizationUrl: initialized.authorizationUrl, accessCode: initialized.accessCode } });
    return Response.json({ authorizationUrl: initialized.authorizationUrl, reference });
  } catch (error) {
    await prisma.payment.updateMany({ where: { orderId: order.id, status: "PENDING" }, data: { status: "FAILED" } });
    return Response.json({ error: error instanceof Error ? error.message : "Could not initialize payment." }, { status: 503 });
  }
}
