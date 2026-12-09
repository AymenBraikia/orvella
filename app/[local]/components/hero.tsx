import { getTranslations } from "next-intl/server";
import HeroView from "./hero_view";
import { current_demo } from "@/app/server/storefront";

export default async function Hero() {
    const t = await getTranslations("home");

    // A lead demo: the seller's video on phones (it is portrait) and a photo of theirs on wider screens.
    const demo = current_demo();
    if (demo) {
        const { title, subtitle } = demo.hero;
        return <HeroView title={title} subtitle={subtitle} discover={t("discover")} href="#new" />;
    }

    return <HeroView title={t("heroTitle")} subtitle={"Discover Watches Worth Remembering"} discover={t("discover")} />;
}
