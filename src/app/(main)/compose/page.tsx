import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ComposeZoop from "@/components/zoop/ComposeZoop";

export default function ComposePage() {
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
      <div className="p-4">
        <ComposeZoop />
      </div>
    </div>
  );
}
