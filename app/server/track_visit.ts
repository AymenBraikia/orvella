"use server";
import { cookies, headers } from "next/headers";
import { collected_data_collection } from "../db/collections";

export type Verdict = "human" | "likely" | "suspect" | "bot" | "owner";
export type Signal = "interaction" | "dwell";

// Crawlers and preview fetchers. "Instagram" is NOT here on purpose: the in-app browser
// sellers use when tapping your DM link has "Instagram" in its user agent.
const BOT_UA =
    /facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher|whatsapp|twitterbot|slackbot|discordbot|telegrambot|linkedinbot|googlebot|google-inspectiontool|bingbot|applebot|skypeuripreview|redditbot|iframely|embedly|headlesschrome|lighthouse|phantomjs|puppeteer|playwright|curl|python-requests|axios|node-fetch|go-http-client|bot\b|crawler|spider|preview/i;
const BOT_ISP = /facebook|meta platforms|amazon|aws|google cloud|microsoft corporation|digitalocean|ovh|hetzner/i;
const OWNER_IPS = (process.env.OWNER_IPS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const cookie_base = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

type Device = { type: "Desktop" | "Laptop" | "Tablet" | "Mobile"; width: number; height: number; os: string };

export async function track_visit(name: string, device: Device, local_date: Date, proof: { signal: Signal; webdriver?: boolean }) {
    if (!name || process.env.NODE_ENV == "development") return;

    const cookieStore = await cookies();
    if (cookieStore.get("analytics_session_id")?.value) return;

    const h = await headers();
    const ua = h.get("user-agent") || "";

    const ip = process.env.NODE_ENV === "production" ? h.get("cf-connecting-ip") || cookieStore.get("ip")?.value || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "" : await get_dev_ip();

    const network = ip ? await get_ip_info(ip) : undefined; // may be undefined: we still record the visit

    const collection = await collected_data_collection();

    const verdict = await classify({ ip, ua, network, proof, name, device, collection });

    const new_session_id = crypto.randomUUID();
    cookieStore.set("analytics_session_id", new_session_id, cookie_base);

    await collection.updateOne(
        { name },
        {
            $push: {
                visits: {
                    device,
                    network: { ip: network?.ip || ip, isp: network?.isp || "Unknown", country: network?.country || h.get("cf-ipcountry") || "Unknown" },
                    local_date,
                    session_id: new_session_id,
                    visited_paths: [],
                    verdict,
                    signal: proof.signal,
                },
            },
            ...(verdict === "human" || verdict === "likely" ? { $set: { visited: true } } : {}),
        },
    );
}

async function classify(args: {
    ip: string;
    ua: string;
    network?: { isp: string; hosting: boolean };
    proof: { signal: Signal; webdriver?: boolean };
    name: string;
    device: Device;
    collection: Awaited<ReturnType<typeof collected_data_collection>>;
}): Promise<Verdict> {
    const { ip, ua, network, proof, name, collection } = args;

    if (ip && OWNER_IPS.includes(ip)) return "owner";

    if (proof.webdriver || BOT_UA.test(ua) || network?.hosting || (network && BOT_ISP.test(network.isp))) return "bot";

    // Same IP already opened a DIFFERENT seller's demo: a real seller only opens their own.
    if (ip) {
        const other = await collection.findOne({ name: { $ne: name }, "visits.network.ip": ip }, { projection: { _id: 1 } });
        if (other) return "suspect";
    }

    return proof.signal === "interaction" ? "human" : "likely";
}

async function get_dev_ip() {
    try {
        return (await (await fetch("https://api.ipify.org?format=json", { signal: AbortSignal.timeout(2500) })).json()).ip as string;
    } catch {
        return "";
    }
}

async function get_ip_info(ip: string) {
    try {
        const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,query,isp,org,country,countryCode,hosting`, { signal: AbortSignal.timeout(2500) });
        if (!response.ok) return;
        const data = await response.json();
        if (data.status === "fail") return;
        return {
            ip: data.query as string,
            isp: (data.isp || data.org || "Unknown") as string,
            country: (data.country || "Unknown") as string,
            country_code: data.countryCode as string,
            hosting: !!data.hosting,
        };
    } catch {
        return;
    }
}
