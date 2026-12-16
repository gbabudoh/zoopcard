import { Suspense } from "react";
import AdSlotClientReport from "@/components/ads/AdSlotClientReport";

async function ReportGate({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <AdSlotClientReport token={token} />;
}

export default function AdSlotClientReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <ReportGate params={params} />
    </Suspense>
  );
}
