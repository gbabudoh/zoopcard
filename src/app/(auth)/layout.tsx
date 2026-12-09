import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth";

async function GuestGate({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }
  return <>{children}</>;
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <GuestGate>{children}</GuestGate>
    </Suspense>
  );
}
