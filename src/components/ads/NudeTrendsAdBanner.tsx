"use client";

import React from "react";
import Image from "next/image";
import { Flame, ExternalLink } from "lucide-react";

interface NudeTrendsAdBannerProps {
  className?: string;
  href?: string;
  imageSrc?: string;
  imageAlt?: string;
  ariaLabel?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  ctaText?: string;
  showTextOverlay?: boolean;
  imageMode?: "cover" | "contain";
}

export function NudeTrendsAdBanner({
  className = "",
  href = "https://nudetrends.afrozex.com",
  imageSrc = "/nudetrends-banner.jpg",
  imageAlt = "Nude Trends - Live Cams and Leaks",
  ariaLabel = "Visit Nude Trends for Live Cams and Leaks",
  eyebrow = "18+ Exclusive Content",
  title = "Nude Trends",
  subtitle = "Discover the hottest trending models, live cams, and exclusive leaked content.",
  ctaText = "Visit Now",
  showTextOverlay = true,
  imageMode = "cover",
}: NudeTrendsAdBannerProps) {
  const isContain = imageMode === "contain";

  return (
    <div className={`w-full my-6 sm:my-8 ${className}`}>
      <a
        href={href}
        target="_blank"
        rel="nofollow sponsored noopener noreferrer"
        aria-label={ariaLabel}
        className="group relative block w-full rounded-2xl overflow-hidden border border-amber-500/50 bg-gradient-to-r from-black via-zinc-950 to-black shadow-[0_0_25px_rgba(245,158,11,0.25)] hover:shadow-[0_0_35px_rgba(245,158,11,0.5)] transition-all duration-300 hover:scale-[1.01]"
      >
        {/* Top Header Bar */}
        {showTextOverlay && (
          <div className="flex items-center justify-between px-3 sm:px-4 py-2 bg-gradient-to-r from-amber-950/80 via-black to-amber-950/80 border-b border-amber-500/30 text-xs">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
              </span>
              <span className="font-bold tracking-widest uppercase text-amber-500 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                {eyebrow}
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-amber-200/70 font-semibold group-hover:text-amber-300 transition-colors">
              <span>Sponsored Ad</span>
              <ExternalLink className="w-3 h-3" />
            </div>
          </div>
        )}

        {/* Banner Image Area */}
        <div className={`relative w-full bg-zinc-900 ${isContain ? "" : "aspect-[4/1.2] sm:aspect-[4.5/1] md:aspect-[5/1]"}`}>
          {isContain ? (
            <img
              src={imageSrc}
              alt={imageAlt}
              className="block w-full h-auto"
              loading="lazy"
            />
          ) : (
            <Image
              src={imageSrc}
              alt={imageAlt}
              fill
              className="object-cover object-center opacity-90 group-hover:opacity-100 transition-opacity duration-300"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 1200px"
              priority={false}
            />
          )}

          {!isContain && <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />}

          {showTextOverlay && !isContain && (
            <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h3 className="text-2xl sm:text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] uppercase tracking-tighter">
                    {title}
                  </h3>
                  <p className="text-white/90 text-xs sm:text-sm md:text-base font-medium mt-1 drop-shadow-md">
                    {subtitle}
                  </p>
                </div>
                <div className="shrink-0">
                  <span className="inline-flex items-center justify-center px-6 py-2.5 sm:py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm sm:text-base rounded-full shadow-lg transition-colors w-full sm:w-auto">
                    {ctaText}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </a>
    </div>
  );
}
