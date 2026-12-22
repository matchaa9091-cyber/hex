"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, HelpCircle, UserPlus, Star, Send, Edit3, Flame, Info, Sparkles, Building2, MapPin } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/logo";
import { ChristmasLogo } from "@/components/ChristmasLogo";
import { ChristmasHeaderBanner } from "@/components/ChristmasHeaderBanner";
import { PasscodeModal } from "@/components/profiles/PasscodeModal";

interface MainItem {
  title: string;
  path: string;
  icon: any;
  isEditAction?: boolean;
}

const mainItems: MainItem[] = [
  { title: "Home", path: "/", icon: Home },
  { title: "Locations", path: "/escorts-in", icon: MapPin },
  { title: "VIP Escorts", path: "/vip", icon: Star },
  { title: "Spas", path: "/spas", icon: Sparkles },
  { title: "Escort Agencies", path: "/escorts-agency", icon: Building2 },
  { title: "About", path: "/about", icon: Info },
  { title: "FAQ", path: "/faq", icon: HelpCircle },
  { title: "Become an escort", path: "/become-escort", icon: UserPlus },
  { title: "Edit My Profile", path: "#edit-profile", icon: Edit3, isEditAction: true },
];

export function AppSidebar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPasscodeModalOpen, setIsPasscodeModalOpen] = useState(false);

  const isPathActive = (path: string) => {
    if (path === "/") {
      return pathname === path;
    }
    return pathname.startsWith(path);
  };

  const DesktopSidebar = () => (
    <Sidebar className="hidden lg:block h-screen sticky top-0 left-0">
      <SidebarContent>
        <div className="p-3 mb-4 bg-[#1a1a1a] rounded-xl flex items-center justify-center">
          <Link href="/" aria-label="Hex Escorts Uganda - home" title="Uganda Escorts - Hex Escorts Uganda" className="flex items-center w-full">
            <span className="sr-only">HEX Escorts UG</span>
            <ChristmasLogo className="w-full h-auto max-w-[260px]" />
          </Link>
        </div>
        
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={!item.isEditAction && isPathActive(item.path)}
                    onClick={(e) => {
                      if (item.isEditAction) {
                        e.preventDefault();
                        setIsPasscodeModalOpen(true);
                      }
                    }}
                  >
                    {item.isEditAction ? (
                      <button
                        type="button"
                        className="flex items-center w-full text-left font-medium text-pink-400 hover:text-pink-300 transition-colors"
                      >
                        <item.icon className="mr-2 h-4 w-4 text-pink-400" />
                        <span>{item.title}</span>
                      </button>
                    ) : (
                      <Link href={item.path} className="flex items-center w-full">
                        <item.icon className="mr-2 h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Bottom Actions: Live Cams & Telegram */}
        <div className="p-4 mt-auto border-t border-gray-800 space-y-2.5">
          {/* Live Cams Button - Golden Nude Trends Theme */}
          <a
            href="https://nudetrends.afrozex.com"
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            className="group relative flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-black font-extrabold shadow-[0_0_15px_rgba(245,158,11,0.4)] hover:shadow-[0_0_22px_rgba(245,158,11,0.7)] transition-all duration-300 hover:scale-[1.02] border border-amber-300/40"
          >
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-80"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
              </span>
              <div className="flex flex-col text-left leading-none">
                <span className="text-[10px] tracking-widest uppercase text-amber-950 font-black flex items-center gap-1">
                  <Flame className="w-3 h-3 text-red-700 fill-red-700 inline" />
                  Nude Trends
                </span>
                <span className="text-sm font-black tracking-tight text-black drop-shadow-sm">
                  Live Cams &amp; Leaks
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-black text-amber-300 uppercase tracking-wider border border-amber-400/50 shadow-sm animate-pulse">
              LIVE
            </span>
          </a>

          {/* Telegram Button */}
          <a
            href="https://t.me/+yX6mljCz8to2ODE0"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-lg bg-[#24A1DE] hover:bg-[#24A1DE]/90 text-white shadow-lg shadow-[#24A1DE]/20 transition-all text-sm font-semibold"
          >
            <Send className="h-4 w-4" />
            Join Telegram Group
          </a>
        </div>
      </SidebarContent>
    </Sidebar>
  );

  const MobileSidebar = () => (
    <div className="lg:hidden fixed top-0 left-0 right-0 z-50 h-[84px] sm:h-[92px] bg-[#1a1a1a] border-b border-gray-800/80 overflow-hidden">
      {/* Festive Christmas Banner running 100% across the header */}
      <div className="absolute inset-0 w-full h-full">
        <ChristmasHeaderBanner className="w-full h-full object-cover" />
      </div>

      {/* Accessible Home Link covering the logo & site name on the left */}
      <Link
        href="/"
        aria-label="Hex Escorts Uganda - home"
        title="Uganda Escorts - Hex Escorts Uganda"
        className="absolute inset-y-0 left-0 w-[72%] z-10"
      >
        <span className="sr-only">HEX Escorts UG</span>
      </Link>

      {/* Hamburger menu button on the right */}
      <div className="absolute inset-y-0 right-3.5 sm:right-4 flex items-center z-20">
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setIsMobileMenuOpen(true)}
            className="h-10 w-10 flex items-center justify-center rounded-xl bg-pink-500/20 border border-pink-500/50 hover:bg-pink-500/30 active:scale-95 transition-all shadow-[0_0_14px_rgba(255,32,121,0.35)] flex-shrink-0"
            aria-label="Open menu"
          >
            <div className="w-5 h-4 flex flex-col justify-between items-center pointer-events-none">
              <span className="w-full h-[2.5px] rounded-full bg-gradient-to-r from-[#ff2079] via-[#ec4899] to-[#f472b6] shadow-[0_0_6px_rgba(255,32,121,0.7)]" />
              <span className="w-full h-[2.5px] rounded-full bg-gradient-to-r from-[#ff2079] via-[#ec4899] to-[#f472b6] shadow-[0_0_6px_rgba(255,32,121,0.7)]" />
              <span className="w-full h-[2.5px] rounded-full bg-gradient-to-r from-[#ff2079] via-[#ec4899] to-[#f472b6] shadow-[0_0_6px_rgba(255,32,121,0.7)]" />
            </div>
          </Button>
          <SheetContent side="right" className="w-[280px] sm:w-[350px] bg-background border-l border-gray-800">
            <div className="p-4">
              <div className="flex items-center justify-between mb-4">
                <SheetTitle className="text-lg font-semibold">Menu</SheetTitle>
              </div>
              <nav className="space-y-2">
                {mainItems.map((item) => (
                  <div key={item.title}>
                    {item.isEditAction ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          setIsPasscodeModalOpen(true);
                        }}
                        className="flex items-center w-full p-2 rounded-md hover:bg-muted text-pink-400 hover:text-pink-300 font-semibold text-left transition-colors"
                      >
                        <item.icon className="mr-2 h-5 w-5 text-pink-400" />
                        <span>{item.title}</span>
                      </button>
                    ) : (
                      <Link
                        href={item.path}
                        className={cn(
                          "flex items-center p-2 rounded-md",
                          isPathActive(item.path) ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        )}
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <item.icon className="mr-2 h-5 w-5" />
                        <span>{item.title}</span>
                      </Link>
                    )}
                  </div>
                ))}
              </nav>

              {/* Bottom Actions in mobile menu: Live Cams & Telegram */}
              <div className="pt-4 mt-4 border-t border-gray-800 space-y-2.5">
                {/* Live Cams Button - Golden Nude Trends Theme */}
                <a
                  href="https://nudetrends.afrozex.com"
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
                  className="group relative flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-black font-extrabold shadow-[0_0_15px_rgba(245,158,11,0.4)] hover:shadow-[0_0_22px_rgba(245,158,11,0.7)] transition-all duration-300 border border-amber-300/40"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-80"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
                    </span>
                    <div className="flex flex-col text-left leading-none">
                      <span className="text-[10px] tracking-widest uppercase text-amber-950 font-black flex items-center gap-1">
                        <Flame className="w-3 h-3 text-red-700 fill-red-700 inline" />
                        Nude Trends
                      </span>
                      <span className="text-sm font-black tracking-tight text-black drop-shadow-sm">
                        Live Cams &amp; Leaks
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-black text-amber-300 uppercase tracking-wider border border-amber-400/50 shadow-sm animate-pulse">
                    LIVE
                  </span>
                </a>

                {/* Telegram Button */}
                <a
                  href="https://t.me/+yX6mljCz8to2ODE0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full px-3 py-2.5 rounded-lg bg-[#24A1DE] hover:bg-[#24A1DE]/90 text-white shadow-lg shadow-[#24A1DE]/20 transition-all text-sm font-semibold"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <Send className="h-5 w-5" />
                  Join our Telegram Group
                </a>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );

  return (
    <>
      <DesktopSidebar />
      <MobileSidebar />
      <PasscodeModal
        isOpen={isPasscodeModalOpen}
        onClose={() => setIsPasscodeModalOpen(false)}
      />
    </>
  );
}
