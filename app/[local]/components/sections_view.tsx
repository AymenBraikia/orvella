import Link from "next/link";
import Image from "next/image";
import FadeInObserver from "./fade_wrapper";

export type SectionCard = { href: string; label: string; explore: string; image: string };

/** "Find your forever piece.": a heading, a line of text and one tall image card per category. */
export default function SectionsView({ heading, subtext, cards }: { heading: string; subtext: string; cards: SectionCard[] }) {
    return (
        <section className="flex flex-col justify-center items-start sm:p-16 p-4 py-8 w-dvw gap-6 scroll-mt-20" id="sections">
            <div className="w-fit flex justify-center items-start flex-col">
                <FadeInObserver>
                    <p className={`lg:text-5xl md:text-4xl text-3xl font-secondary tracking-wide text-gold`}>{heading}</p>
                </FadeInObserver>
            </div>
            <div className="w-fit flex justify-center items-start flex-col">
                <FadeInObserver delay={100}>
                    <p className="text-shine sm:text-base text-sm">{subtext}</p>
                </FadeInObserver>
            </div>

            <div className={`w-full sm-w-fit flex-center gap-4 font-primary flex-wrap`}>
                {cards.map((card, i) => (
                    <div key={card.href} className="w-full lg:aspect-2/3 sm:aspect-square aspect-4/5 sm:w-[calc(50%-8px)] lg:w-[calc(25%-16px)] bg-primary">
                        <FadeInObserver delay={200 + i * 100}>
                            <Link href={card.href} className="relative w-full h-full flex justify-end items-start flex-col gap-0 p-2 group overflow-hidden">
                                <h3 className="text-gold font-semibold title5! xl:title3!">{card.label}</h3>
                                <h5 className="underline text-foreground capitalize title6! xl:title5!">{card.explore}</h5>
                                {/* shadow */}
                                <div className="w-full h-1/20 min-h-10 absolute bottom-0 left-1/2 bg-background -translate-x-1/2 blur-[25px] -z-5"></div>
                                <Image alt={card.label} src={card.image} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 25vw" className="-z-10 transition-default group-hover:scale-110"></Image>
                            </Link>
                        </FadeInObserver>
                    </div>
                ))}
            </div>
        </section>
    );
}
