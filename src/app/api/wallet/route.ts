import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in to view your wallet." }, { status: 401 });
  const wallet = await prisma.wallet.findUnique({ where: { userId: user.id }, select: { balance: true, currency: true, transactions: { orderBy: { createdAt: "desc" }, take: 30, select: { id: true, type: true, status: true, amount: true, reference: true, description: true, createdAt: true } } } });
  return Response.json({ wallet: wallet ?? { balance: 0, currency: "NGN", transactions: [] } });
}
