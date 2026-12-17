import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
const schema = z.object({ decision: z.enum(["APPROVED", "REJECTED", "PAID"]), adminNote: z.string().trim().max(500).optional() });
export async function PATCH(request: Request, context: { params: Promise<{ payoutId: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return Response.json({ error: "Administrator access is required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: "Invalid payout decision." }, { status: 400 });
  const { payoutId } = await context.params;
  try {
    const payout = await prisma.$transaction(async tx => {
      const current = await tx.vendorPayout.findUnique({ where: { id: payoutId } });
      if (!current) throw new Error("Payout request not found.");
      if (current.status === "PAID" || current.status === "REJECTED") throw new Error("This payout has already been closed.");
      if (parsed.data.decision === "PAID" && current.status !== "APPROVED") throw new Error("Approve the payout before marking it paid.");
      return tx.vendorPayout.update({ where: { id: payoutId }, data: { status: parsed.data.decision, adminNote: parsed.data.adminNote } });
    });
    return Response.json({ payout });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Payout update failed." }, { status: 400 }); }
}
