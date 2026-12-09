"use client";
import { Item } from "@/types/item";
import Image from "next/image";
import { item_price } from "../(site)/lib/price_format";
import { useCurrency } from "../(site)/context/currencyContext";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import dynamic from "next/dynamic";

const QuickViewModal = dynamic(() => import("./quick_view"), {
    ssr: false,
});

export default function Featured_Card({ data }: { data: Item }) {
    const t = useTranslations("common");
    const currency = useCurrency();

    const [play, set_play] = useState<boolean>(false);
    const [index, set_index] = useState<number>(0);

    const [view, set_view] = useState<null | Item>(null);

    useEffect(() => {
        if (play) {
            const timeout = setTimeout(() => set_index((prev) => (prev + 1) % data.images.length), 1000);

            return () => clearTimeout(timeout);
        } else set_index(0);
    }, [play, index]);

    return (
        <>
            <div
                aria-label={`${data.display_name}`}
                className="h-fit sm:h-120 w-full flex flex-col justify-start items-start gap-4 transition-long group cursor-pointer"
                onMouseEnter={() => set_play(true)}
                onMouseLeave={() => set_play(false)}
                onClick={() => set_view(data)}
            >
                <div className="relative w-full h-full min-h-100 flex-center overflow-hidden bg-primary">
                    {data.images.map((src, i) => (
                        <Image
                            key={src}
                            src={src}
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 25vw"
                            fill
                            alt={data.display_name}
                            fetchPriority={i == 0 ? "auto" : "low"}
                            className={`select-none brightness-80 group-hover:brightness-100 transition-default ${index == i ? "opacity-100 transition-default blur-none" : "opacity-0"}`}
                        />
                    ))}
                    <div className="absolute bottom-2 left-2 bg-primary text-gold p-2 border text-xs sm:text-sm group-hover:opacity-0 opacity-100 transition-default">{data.condition.replaceAll("-", " ")}</div>
                </div>
                <div className="w-full flex flex-col justify-start items-start max-h-30 min-h-20">
                    <h5 className="sm:title6 title4 font-secondary capitalize text-gold">{data.display_name}</h5>
                    <h6 className="sm:title6 title5 font-secondary">{item_price(data.price, currency, t("priceOnRequest"))}</h6>
                </div>
            </div>
            <QuickViewModal view={view} onClose={() => set_view(null)} />
        </>
    );
}
