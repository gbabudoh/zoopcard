import { Suspense } from "react";
import PublicProfileView from "@/components/profile/PublicProfileView";

async function PublicProfileContent({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <PublicProfileView username={username} />;
}

export default function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-12 text-sm text-muted">Loading profile...</div>}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
