// runs one time
"use client";

import { track_visit } from "@/app/server/track_visit";
import { useEffect } from "react";

// Not demo pages: add any other non-seller routes you have.
const RESERVED = new Set(["en", "ar", "es", "de", "fr", "it", "tr", "admin", "auth", "why", "not_found"]);

export default function AnalyticsOneTime() {
    useEffect(() => {
        const name = location.pathname.match(/^\/(?:(?:en|ar|es|de|fr|it|tr)\/)?([\w-]+)/i)?.[1];
        if (!name || RESERVED.has(name.toLowerCase())) return;

        const device = get_device_info();
        const local_date = new Date();
        let sent = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const send = (signal: "interaction" | "dwell") => {
            if (sent) return;
            sent = true;
            cleanup();
            track_visit(name, device, local_date, { signal, webdriver: navigator.webdriver === true }).catch(() => {});
        };

        const onInteract = () => send("interaction");
        const onScroll = () => {
            if (window.scrollY > 0) send("interaction");
        };
        const arm = () => {
            clearTimeout(timer);
            if (document.visibilityState === "visible") timer = setTimeout(() => send("dwell"), 4000);
        };

        const events = ["pointerdown", "touchstart", "keydown"] as const;
        events.forEach((e) => window.addEventListener(e, onInteract, { passive: true }));
        window.addEventListener("scroll", onScroll, { passive: true });
        document.addEventListener("visibilitychange", arm);
        arm();

        function cleanup() {
            events.forEach((e) => window.removeEventListener(e, onInteract));
            window.removeEventListener("scroll", onScroll);
            document.removeEventListener("visibilitychange", arm);
            clearTimeout(timer);
        }
        return cleanup;
    }, []);

    return null;
}

function get_device_info() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ua = navigator.userAgent;

    let os = "Unknown";
    if (/windows nt/i.test(ua)) os = "Windows";
    else if (/mac os x/i.test(ua)) os = "macOS";
    else if (/linux/i.test(ua) && !/android/i.test(ua)) os = "Linux";
    else if (/android/i.test(ua)) os = "Android";
    else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";

    let type: "Desktop" | "Laptop" | "Tablet" | "Mobile" = "Desktop";
    const isTouch = navigator.maxTouchPoints > 0;

    if (/mobi|android|iphone/i.test(ua) && width < 768) type = "Mobile";
    else if (/ipad|tablet/i.test(ua) || (isTouch && width >= 768 && width <= 1024)) type = "Tablet";
    else if (isTouch || width <= 1366) type = "Laptop";
    else type = "Desktop";

    return { type, width, height, os };
}
