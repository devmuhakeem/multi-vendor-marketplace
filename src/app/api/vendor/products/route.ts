import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
 const user=await getSessionUser();if(!user)return Response.json({error:"Sign in to view vendor products."},{status:401});
 const vendor=await prisma.vendor.findUnique({where:{userId:user.id},select:{id:true,status:true}});
 if(!vendor||vendor.status!=="APPROVED")return Response.json({error:"An approved vendor account is required."},{status:403});
 const products=await prisma.product.findMany({where:{vendorId:vendor.id},orderBy:{createdAt:"desc"},select:{id:true,name:true,category:true,price:true,stock:true,active:true,createdAt:true}});
 return Response.json({products});
}
