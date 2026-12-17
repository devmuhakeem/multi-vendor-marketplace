import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in to view vendor earnings." }, { status: 401 });
  const vendor = await prisma.vendor.findUnique({ where: { userId: user.id }, select: { id: true, status: true } });
  if (!vendor || vendor.status !== "APPROVED") return Response.json({ error: "An approved vendor account is required." }, { status: 403 });
  const [earnings, payouts] = await Promise.all([
    prisma.vendorEarning.findMany({ where: { vendorId: vendor.id }, orderBy: { createdAt: "desc" }, take: 100, include: { allocations: { select: { amount: true, payout: { select: { status: true } } } }, orderItem: { select: { productName: true, quantity: true } } } }),
    prisma.vendorPayout.findMany({ where: { vendorId: vendor.id }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, amount: true, status: true, reference: true, createdAt: true } })
  ]);
  const available = earnings.reduce((sum, earning) => sum + earning.netAmount - earning.allocations.reduce((used, allocation) => used + (allocation.payout.status === "REJECTED" ? 0 : allocation.amount), 0), 0);
  return Response.json({ available, earnings, payouts });
}
