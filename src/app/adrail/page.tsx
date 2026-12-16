import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import AdRailDashboard from "@/components/ads/AdRailDashboard";

async function AdRailGate() {
  await connection();
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    redirect("/login");
  }

  return <AdRailDashboard />;
}

export default function AdRailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <AdRailGate />
    </Suspense>
  );
}
