import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
 const user=await getSessionUser(); if(!user)return Response.json({error:"Sign in to view your vendor account."},{status:401});
 const vendor=await prisma.vendor.findUnique({where:{userId:user.id},select:{id:true,storeName:true,slug:true,description:true,supportEmail:true,supportPhone:true,status:true,createdAt:true}});
 return Response.json({vendor,userRole:user.role});
}
