import Image from "next/image";

export default function Hero_Background({ sources, index }: { sources: string[]; index: number }) {
    return sources.map((src, i) => (
        <Image
            fetchPriority={i < 2 ? "high" : "low"}
            key={src}
            src={src}
            alt=""
            aria-hidden="true"
            fill
            preload
            sizes="120vw"
            quality={100}
            className={`transition-long -z-30 object-cover ${i == index ? "opacity-100 blur-none" : "opacity-0 blur-xl"}`}
        />
    ));
}
