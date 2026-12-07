import Dropdown from "@/app/components/dropdown";
import { getTranslations } from "next-intl/server";

type FaqItem = {
    q: string;
    a: string;
};

export default async function FaqPage() {
    const t = await getTranslations("faq");
    const paymentItems = t.raw("categories.payments.items") as FaqItem[];
    const watchItems = t.raw("categories.watches.items") as FaqItem[];
    const withdrawalItems = t.raw("categories.withdrawalWarranty.items") as FaqItem[];

    return (
        <div className="flex justify-center items-start flex-col w-full gap-10 py-20">
            <h1 className="font-secondary text-gold">{t("heading")}</h1>

            <div className="flex justify-center items-start flex-col gap-6 w-full">
                <h3 className="font-medium text-gold font-secondary">{t("categories.payments.heading")}</h3>

                <Dropdown titles={paymentItems.map((item) => item.q)}>
                    <p className="text-gold">{paymentItems[0].a}</p>
                    <p className="text-gold">{paymentItems[1].a}</p>
                    <p className="text-gold">{paymentItems[2].a}</p>
                    <p className="text-gold">{paymentItems[3].a}</p>
                </Dropdown>

                <h3 className="font-medium text-gold font-secondary">{t("categories.watches.heading")}</h3>

                <Dropdown titles={watchItems.map((item) => item.q)}>
                    <p className="text-gold">{watchItems[0].a}</p>
                    <p className="text-gold">{watchItems[1].a}</p>
                    <p className="text-gold">{watchItems[2].a}</p>
                    <p className="text-gold">{watchItems[3].a}</p>
                    <p className="text-gold">{watchItems[4].a}</p>
                    <p className="text-gold">{watchItems[5].a}</p>
                    <p className="text-gold">{watchItems[6].a}</p>
                    <p className="text-gold">{watchItems[7].a}</p>
                    <p className="text-gold">{watchItems[8].a}</p>
                    <p className="text-gold">{watchItems[9].a}</p>
                    <p className="text-gold">{watchItems[10].a}</p>
                    <p className="text-gold">{watchItems[11].a}</p>
                </Dropdown>

                <h3 className="font-medium text-gold font-secondary">{t("categories.withdrawalWarranty.heading")}</h3>

                <Dropdown titles={withdrawalItems.map((item) => item.q)}>
                    <p className="text-gold">{withdrawalItems[0].a}</p>
                    <p className="text-gold">{withdrawalItems[1].a}</p>
                </Dropdown>
            </div>
        </div>
    );
}
