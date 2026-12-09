import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import SuperAdminManager from "@/components/admin/SuperAdminManager";

async function SuperAdminGate() {
  await connection();
  const admin = await getAdminSession();
  if (!admin || admin.role !== "SUPER_ADMIN") {
    redirect("/admin");
  }

  return <SuperAdminManager />;
}

export default function SuperAdminAccountsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-muted">Verifying Super Admin access...</div>}>
      <SuperAdminGate />
    </Suspense>
  );
}
