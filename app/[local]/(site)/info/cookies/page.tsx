import { getLocale, getTranslations } from "next-intl/server";
import { store_identity } from "@/app/server/store_identity";
import { BASE_URL } from "../../lib/site_url";

export default async function CookiesPage() {
    const store = await store_identity();

    const t = await getTranslations("legal.cookiePolicy");
    const common = await getTranslations("common");
    const locale = await getLocale();

    const lastUpdated = new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(new Date("2026-01-08"));

    const synchronizedDate = new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(new Date("2026-06-30"));

    const cookieTypes = [
        {
            heading: t("cookieTypes.technical.heading"),
            text: t("cookieTypes.technical.text"),
        },
        {
            heading: t("cookieTypes.statistics.heading"),
            text: t("cookieTypes.statistics.text"),
        },
        {
            heading: t("cookieTypes.marketing.heading"),
            text: t("cookieTypes.marketing.text"),
        },
    ];

    const consentSettings = [
        {
            heading: t("consentSettings.functional.heading"),
            text: t("consentSettings.functional.text"),
        },
        {
            heading: t("consentSettings.statistics.heading"),
            text: t("consentSettings.statistics.text"),
        },
        {
            heading: t("consentSettings.marketing.heading"),
            text: t("consentSettings.marketing.text"),
        },
    ];

    const rights = t.raw("yourRights.items") as string[];

    return (
        <div className="flex justify-center items-start flex-col w-full gap-4 py-20">
            <h1 className="text-gold font-secondary">{t("heading")}</h1>

            <p>
                {t("lastUpdatedNote", {
                    date: lastUpdated,
                })}
            </p>

            <ul className="list-decimal list gap-6">
                <li className="text-2xl text-gold">
                    {t("introduction.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("introduction.text")}</p>
                </li>

                <li className="text-2xl text-gold">
                    {t("whatAreCookies.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("whatAreCookies.text")}</p>
                </li>

                <li className="text-2xl text-gold">
                    {t("whatAreScripts.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("whatAreScripts.text")}</p>
                </li>

                <li className="text-2xl text-gold">
                    {t("whatIsAWebBeacon.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("whatIsAWebBeacon.text")}</p>
                </li>

                <li className="text-2xl text-gold">
                    {t("cookieTypes.heading")}

                    <ul className="list-decimal list gap-4">
                        {cookieTypes.map((cookie) => (
                            <li className="text-[18px]" key={cookie.heading}>
                                {cookie.heading}
                                <p className="text-[14px] mt-2 text-foreground">{cookie.text}</p>
                            </li>
                        ))}
                    </ul>
                </li>

                <li className="text-2xl text-gold">
                    {t("placedCookies.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("placedCookies.text")}</p>
                </li>

                <li className="text-2xl text-gold">
                    {t("consent.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("consent.text")}</p>

                    <div className="mt-2">
                        <h6 className="text-foreground">{t("consentSettings.heading")}</h6>

                        <ul className="list-decimal list gap-4">
                            {consentSettings.map((setting) => (
                                <li className="text-[16px] mt-2" key={setting.heading}>
                                    {setting.heading}

                                    <p className="text-[14px] mt-2 text-foreground">{setting.text}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </li>

                <li className="text-2xl text-gold">
                    {t("managingCookies.heading")}
                    <p className="text-[14px] mt-2 text-foreground">{t("managingCookies.text")}</p>
                </li>

                <li className="text-2xl text-gold">
                    {t("yourRights.heading")}
                    <p className="text-[14px] mt-4 text-foreground">{t("yourRights.intro")}</p>

                    <ul className="list-disc list gap-4 text-[14px] mt-4 text-secondary">
                        {rights.map((right) => (
                            <li key={right}>{right}</li>
                        ))}
                    </ul>
                </li>

                <li className="text-2xl text-gold">
                    {t("contact.heading")}

                    <div className="text-[14px] mt-2 flex flex-col justify-start items-start gap-2 text-foreground">
                        <p>{t("contact.intro")}</p>

                        <p>{store.legal_name}</p>
                        {store.store_name != store.legal_name && <p>{store.store_name}</p>}
                        <p>{store.address.street}</p>
                        <p>
                            {store.address.postcode} {store.address.city}
                        </p>
                        <p>{store.address.country}</p>
                        <p>Website: {BASE_URL}</p>
                        <p>Email: {store.email}</p>
                        <p>
                            {common("contactLabels.phonePrimary")}: {store.phone}
                        </p>

                        <p className="mt-2">
                            {t("syncNote", {
                                date: synchronizedDate,
                            })}
                        </p>
                    </div>
                </li>
            </ul>
        </div>
    );
}
