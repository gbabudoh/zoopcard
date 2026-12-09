import Sidebar from "@/components/layout/Sidebar";
import RightPanel from "@/components/layout/RightPanel";
import MobileNav from "@/components/layout/MobileNav";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex justify-center">
      <div className="flex w-full max-w-[1280px]">
        {/* Left sidebar — hidden on mobile */}
        <div className="hidden lg:block">
          <Sidebar />
        </div>

        {/* Main content */}
        <main className="flex-1 min-w-0 border-x border-border">
          {children}
        </main>

        {/* Right panel — hidden on smaller screens */}
        <RightPanel />
      </div>

      {/* Mobile bottom nav */}
      <MobileNav />
    </div>
  );
}
