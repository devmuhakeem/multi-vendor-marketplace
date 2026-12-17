import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
const schema = z.object({ amount: z.number().int().min(1000) });
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in to request a payout." }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: "Payout amount must be at least ₦1,000." }, { status: 400 });
  const vendor = await prisma.vendor.findUnique({ where: { userId: user.id }, select: { id: true, status: true } });
  if (!vendor || vendor.status !== "APPROVED") return Response.json({ error: "An approved vendor account is required." }, { status: 403 });
  try {
    const payout = await prisma.$transaction(async tx => {
      const earnings = await tx.vendorEarning.findMany({ where: { vendorId: vendor.id, status: "AVAILABLE" }, orderBy: { createdAt: "asc" }, include: { allocations: { where: { payout: { is: { status: { not: "REJECTED" } } } }, select: { amount: true } } } });
      const balances = earnings.map(earning => ({ id: earning.id, remaining: earning.netAmount - earning.allocations.reduce((sum, allocation) => sum + allocation.amount, 0) })).filter(item => item.remaining > 0);
      const available = balances.reduce((sum, item) => sum + item.remaining, 0);
      if (available < parsed.data.amount) throw new Error("Requested payout exceeds your available earnings.");
      const payout = await tx.vendorPayout.create({ data: { vendorId: vendor.id, amount: parsed.data.amount, reference: "MKPAYOUT-" + randomBytes(10).toString("hex") } });
      let remaining = parsed.data.amount;
      for (const balance of balances) {
        if (remaining <= 0) break;
        const allocation = Math.min(remaining, balance.remaining);
        await tx.vendorPayoutAllocation.create({ data: { payoutId: payout.id, earningId: balance.id, amount: allocation } });
        remaining -= allocation;
      }
      if (remaining !== 0) throw new Error("Unable to allocate earnings for this payout.");
      return payout;
    }, { isolationLevel: "Serializable" });
    return Response.json({ payout }, { status: 201 });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Could not request payout." }, { status: 400 }); }
}
