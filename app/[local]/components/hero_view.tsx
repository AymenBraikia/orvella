"use client";

import Link from "next/link";
import Hero_Background from "./hero_background";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

const sources = ["/banner1.webp", "/banner2.webp", "/banner3.webp", "/banner4.webp", "/banner5.webp"];

export default function HeroView({ title, subtitle, discover, href = "#sections" }: { title: string; subtitle: string; discover: string; href?: string }) {
    const [index, set_index] = useState(0);
    const t = useTranslations("home");
    const subtitles = t.raw("heroSubtitles") as string[];

    useEffect(() => {
        if (sources.length <= 1) return;

        const timeout = setTimeout(() => set_index((prev) => (prev + 1) % sources.length), 4000);

        return () => clearTimeout(timeout);
    }, [index, sources.length]);

    return (
        <section className="flex-col flex-center w-dvw h-dvh fixed top-0 inset-s-0 text-white">
            <Hero_Background sources={sources} index={index} />

            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-radial dark:from-black/30 dark:to-black/75 from-black/15 to-black/60" />

            <div className="flex-center flex-col font-primary gap-2 text-center px-4 w-full">
                <h1 className="tracking-widest font-light! text-gold">{title}</h1>

                <div className="relative w-full h-12 sm:h-10">
                    {subtitles.map((sub, i) => (
                        <p
                            key={sub}
                            className={`tracking-wider dark:text-shine italic font-secondary absolute w-full left-1/2 -translate-x-1/2 font-normal! ${i == index ? "opacity-100 blur-none sm:title4 md:title2 title4  transition-long" : "opacity-0 blur-sm sm:title3 title5 "}`}
                        >
                            {subtitles[index] || subtitle}
                        </p>
                    ))}
                </div>

                <Link href={href} aria-label={discover} className="underline text-gold tracking-wider title4">
                    {discover}
                </Link>
            </div>
        </section>
    );
}
