"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import Header from "@/components/common/header";
import ScoreboardPreview from "@/components/dashboard/ScoreboardPreview";
import StreamingSource from "@/components/dashboard/StreamingSource";
import LiveMatchControl from "@/components/dashboard/LiveMatchControl";
import Footer from "@/components/common/footer";
import gsap from "gsap";
import { useScoreboardInit } from "@/hooks/useScoreboardInit";
import { useAutoSave } from "@/hooks/useAutoSave";
import { useTimerAutoSave } from "@/hooks/useTimerAutoSave";
import { useRunningTextAutoSave } from "@/hooks/useRunningTextAutoSave";
import { useMomentBannerAutoSave } from "@/hooks/useMomentBannerAutoSave";

export default function DashboardPage() {
  useScoreboardInit(); // Panggil hook inisialisasi di sini
  useAutoSave(); // Auto-save trigger
  useTimerAutoSave();
  useRunningTextAutoSave();
  useMomentBannerAutoSave();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(
        containerRef.current.children,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.24, stagger: 0.04, ease: "power3.out" }
      );
    }
  }, []);

  return (
    <main className="relative min-h-screen w-full bg-[#0C0C0C] flex flex-col font-poppins selection:bg-purple-500/30">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/custompage/BACKGROUND_CUSTOM.png"
          alt="Dashboard Background"
          fill
          className="object-cover opacity-80"
          priority
        />
        {/* Optional overlay gradient for better readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0C0C0C]/30 via-transparent to-[#0C0C0C]/60" />
      </div>

      {/* Reused Header */}
      <Header />

      {/* Main Dashboard Content - Single Column Layout */}
      <div ref={containerRef} className="relative z-10 w-full max-w-[1300px] mx-auto px-4 sm:px-8 pt-[120px] pb-12 flex-1 flex flex-col gap-6">
        <ScoreboardPreview />
        <StreamingSource />
        <LiveMatchControl />
      </div>

      {/* Footer */}
      <div className="relative z-10 mt-auto">
        <Footer />
      </div>
    </main>
  );
}
