"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ReactLenis } from "lenis/react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void) {
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    mediaQuery.addEventListener("change", callback);
    return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot() {
    return false;
}

export default function SmoothScroll({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const prefersReducedMotion = useSyncExternalStore(
        subscribeReducedMotion,
        getReducedMotionSnapshot,
        getReducedMotionServerSnapshot
    );

    if (
        prefersReducedMotion ||
        pathname?.startsWith("/dashboard") ||
        pathname?.startsWith("/obs")
    ) {
        return <>{children}</>;
    }

    return (
        <ReactLenis
            root
            options={{
                lerp: 0.08,
                duration: 1.2,
                smoothWheel: true,
            }}
        >
            {children}
        </ReactLenis>
    );
}