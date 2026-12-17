import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { initializePaystackPayment } from "@/lib/payments";

const schema = z.object({ amount: z.number().int().min(500).max(10000000) });
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in before funding your wallet." }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: "Enter a wallet deposit between ₦500 and ₦10,000,000." }, { status: 400 });
  const reference = "MKWAL-" + randomBytes(12).toString("hex");
  try {
    const result = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
      const walletTransaction = await tx.walletTransaction.create({ data: { walletId: wallet.id, type: "DEPOSIT", status: "PENDING", amount: parsed.data.amount, reference, description: "Wallet funding via Paystack" } });
      const payment = await tx.payment.create({ data: { userId: user.id, walletTransactionId: walletTransaction.id, kind: "WALLET_TOPUP", provider: "PAYSTACK", reference, amountKobo: parsed.data.amount * 100, currency: "NGN" } });
      return { paymentId: payment.id };
    });
    const appUrl = process.env.APP_URL || new URL(request.url).origin;
    const initialized = await initializePaystackPayment({ email: user.email, amountNaira: parsed.data.amount, reference, callbackUrl: `${appUrl}/payment/callback`, metadata: { kind: "WALLET_TOPUP", paymentId: result.paymentId, userId: user.id } });
    await prisma.payment.update({ where: { id: result.paymentId }, data: { authorizationUrl: initialized.authorizationUrl, accessCode: initialized.accessCode } });
    return Response.json({ authorizationUrl: initialized.authorizationUrl, reference });
  } catch (error) {
    await prisma.payment.updateMany({ where: { reference, status: "PENDING" }, data: { status: "FAILED" } });
    await prisma.walletTransaction.updateMany({ where: { reference, status: "PENDING" }, data: { status: "FAILED" } });
    return Response.json({ error: error instanceof Error ? error.message : "Could not initialize wallet funding." }, { status: 503 });
  }
}
