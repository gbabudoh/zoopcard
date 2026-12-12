import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ComposeZoop from "@/components/zoop/ComposeZoop";
import FirstZoopPrompt from "@/components/onboarding/FirstZoopPrompt";

export default async function ComposePage() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const zoopCount = userId
    ? await prisma.zoop.count({ where: { authorId: userId, isRezoop: false } })
    : 1;
  const isFirstZoop = zoopCount === 0;

  return (
    <div className="pb-20 lg:pb-6">
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border px-4 h-14 flex items-center gap-4">
        <Link
          href="/"
          aria-label="Back to home"
          className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="text-lg font-bold tracking-tight text-text-primary">New Zoop</h1>
      </header>
      <div className="p-4">{isFirstZoop ? <FirstZoopPrompt /> : <ComposeZoop />}</div>
    </div>
  );
}
