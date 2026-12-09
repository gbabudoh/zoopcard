import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import AdminSidebar from "@/components/admin/AdminSidebar";

async function AdminGate({ children }: { children: React.ReactNode }) {
  await connection();
  const admin = await getAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      <AdminSidebar admin={admin} />
      <main className="flex-1 min-w-0 p-6 lg:p-8 max-w-6xl">{children}</main>
    </div>
  );
}

export default function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
