import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { settleVerifiedPayment, verifyPaystackReference } from "@/lib/payments";

const schema = z.object({ reference: z.string().min(8).max(120) });
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in to verify your payment." }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: "Invalid payment reference." }, { status: 400 });
  try {
    const payment = await prisma.payment.findFirst({ where: { reference: parsed.data.reference, userId: user.id } });
    if (!payment) return Response.json({ error: "Payment reference not found." }, { status: 404 });
    if (payment.status === "PAID") return Response.json({ status: "PAID" });
    const verified = await verifyPaystackReference(payment.reference);
    await settleVerifiedPayment(payment.reference, verified.amount, verified.currency);
    return Response.json({ status: "PAID" });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Payment verification failed." }, { status: 400 });
  }
}
