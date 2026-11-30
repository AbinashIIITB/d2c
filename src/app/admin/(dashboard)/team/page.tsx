import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/auth";
import { TeamAccess } from "@/components/admin/TeamAccess";

export default async function TeamPage() {
  const user = await getAdminUser();
  if (user?.role !== "SUPER_ADMIN") redirect("/admin");
  return <TeamAccess currentId={user.id} />;
}
