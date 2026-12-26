import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LogOut, ShieldCheck } from "lucide-react";
import { Brand } from "./Brand";
import campusAsset from "@/assets/kcet_campus.jpeg.asset.json";
import logoAsset from "@/assets/kcet_logo.jpeg.asset.json";
import { Button } from "@/components/ui/button";

interface CampusHeroProps {
  activePortal: "student" | "kiosk" | "admin";
  studentRoll?: string | null;
  onSignOut?: () => void;
  compact?: boolean;
  locked?: boolean;
}

export function CampusHero({
  activePortal,
  studentRoll,
  onSignOut,
  compact = false,
  locked = false,
}: CampusHeroProps) {
  const [bannerFailed, setBannerFailed] = useState(false);
  const bannerImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = bannerImgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setBannerFailed(true);
    }
  }, []);

  return (
    <header className="kcet-hero-fallback relative overflow-hidden border-b border-border/40">
      {!bannerFailed && (
        <img
          ref={bannerImgRef}
          src={campusAsset.url}
          alt=""
          aria-hidden="true"
          onError={() => setBannerFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}
      <div className="kcet-hero-overlay absolute inset-0" />

      <div
        className={`relative mx-auto max-w-7xl pl-16 pr-4 sm:pr-6 ${compact ? "py-4 sm:py-5" : "py-6 sm:py-9"}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={logoAsset.url}
              alt="KCET Logo"
              className="h-11 w-11 rounded-full bg-card p-0.5 shadow-md sm:h-13 sm:w-13"
            />
            <div>
              
              <h1
                className={`mt-1 font-display leading-tight font-extrabold tracking-tight text-kiosk-foreground ${
                  compact ? "text-lg sm:text-2xl" : "text-xl sm:text-3xl lg:text-4xl"
                }`}
              >
                <Brand />
              </h1>
            </div>
          </div>

          {!locked && <nav aria-label="Portal navigation" className="flex flex-wrap items-center gap-2">
            
            {activePortal !== "student" && (<>
            <Link
              to="/admin"
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activePortal === "admin"
                  ? "bg-brand-purple text-brand-purple-foreground shadow-md"
                  : "bg-kiosk-panel/80 text-kiosk-foreground hover:bg-kiosk-panel"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Management
            </Link>
            </>)}

            {studentRoll && onSignOut && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={onSignOut}
                className="rounded-full"
              >
                <span className="font-mono text-xs">{studentRoll}</span>
                <LogOut className="ml-1 h-3.5 w-3.5" />
              </Button>
            )}
          </nav>}
        </div>
      </div>
    </header>
  );
}