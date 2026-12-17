import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

const paystackSecret = () => {
  const value = process.env.PAYSTACK_SECRET_KEY;
  if (!value) throw new Error("Paystack is not configured. Add PAYSTACK_SECRET_KEY to the server environment.");
  return value;
};

export async function initializePaystackPayment(input: { email: string; amountNaira: number; reference: string; callbackUrl: string; metadata: Record<string, string> }) {
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${paystackSecret()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: input.email, amount: Math.round(input.amountNaira * 100), currency: "NGN", reference: input.reference, callback_url: input.callbackUrl, metadata: input.metadata })
  });
  const data = await response.json();
  if (!response.ok || !data.status || !data.data?.authorization_url) throw new Error(data.message || "Paystack could not initialize this payment.");
  return { authorizationUrl: data.data.authorization_url as string, accessCode: data.data.access_code as string };
}

export async function verifyPaystackReference(reference: string) {
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${paystackSecret()}` }, cache: "no-store" });
  const data = await response.json();
  if (!response.ok || !data.status || data.data?.status !== "success") throw new Error("Payment has not been confirmed by Paystack.");
  return data.data as { reference: string; amount: number; currency: string; status: string; paid_at?: string };
}

export function verifyPaystackSignature(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const expected = createHmac("sha512", paystackSecret()).update(rawBody).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, "hex"); } catch { return false; }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function settleVerifiedPayment(reference: string, providerAmountKobo: number, currency: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { reference }, include: { order: { include: { items: true } }, walletTransaction: true } });
    if (!payment) throw new Error("Payment reference was not found.");
    if (payment.status === "PAID") return { alreadySettled: true, kind: payment.kind };
    if (payment.status !== "PENDING" || payment.amountKobo !== providerAmountKobo || payment.currency !== currency || currency !== "NGN") throw new Error("Payment details do not match the pending transaction.");

    // Claim the pending reference atomically. Concurrent webhook and callback requests
    // cannot credit a wallet or create vendor earnings twice.
    const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING", amountKobo: providerAmountKobo, currency }, data: { status: "PAID", paidAt: new Date() } });
    if (claimed.count !== 1) {
      const current = await tx.payment.findUnique({ where: { id: payment.id }, select: { status: true } });
      if (current?.status === "PAID") return { alreadySettled: true, kind: payment.kind };
      throw new Error("Payment is already being processed. Please check again shortly.");
    }

    if (payment.kind === "ORDER") {
      if (!payment.order || payment.order.paymentStatus !== "UNPAID" || payment.order.total * 100 !== providerAmountKobo) throw new Error("Order payment does not match the outstanding order balance.");
      await tx.order.update({ where: { id: payment.order.id }, data: { paymentStatus: "PAID", status: "CONFIRMED" } });
      for (const item of payment.order.items) {
        const vendor = await tx.vendor.findUniqueOrThrow({ where: { id: item.vendorId }, select: { commissionBps: true } });
        const gross = item.unitPrice * item.quantity;
        const commission = Math.floor(gross * vendor.commissionBps / 10000);
        await tx.vendorEarning.create({ data: { vendorId: item.vendorId, orderItemId: item.id, grossAmount: gross, commissionAmount: commission, netAmount: gross - commission } });
      }
    } else {
      if (!payment.walletTransaction || payment.walletTransaction.status !== "PENDING") throw new Error("Wallet deposit is not pending.");
      await tx.wallet.update({ where: { id: payment.walletTransaction.walletId }, data: { balance: { increment: payment.walletTransaction.amount } } });
      await tx.walletTransaction.update({ where: { id: payment.walletTransaction.id }, data: { status: "COMPLETED" } });
    }
    return { alreadySettled: false, kind: payment.kind };
  });
}
