/**
 * Builds a lead demo (demos/<slug>.json + public/demos/<slug>/) from a folder of the seller's
 * material, like the Galeria demo. Then import its watches as store products:
 *   npx tsx scripts/build-lead-demo.ts "star watch" --name "Star Watches"
 *   npx tsx --conditions=react-server scripts/create-demo.ts demos/star-watches.json [--production]
 *
 * The folder:
 *   logo.(png|jpg)                       required. A plain white background is made transparent.
 *   logo_no_text.(png|jpg)               optional: the icon (phones' header). Else the logo.
 *   logo_horizontal.(png|jpg)            optional: the footer. Else the icon.
 *   favicon.ico                          optional. Else made from the icon.
 *   hero_vid.mp4                         optional: the phones' hero video, copied as it is.
 *   <n>/*.{jpg,jpeg,png,webp}             one folder per watch: its photos and optional caption.
 *                                        A missing/unrecognized caption gets safe fallback metadata.
 *
 * Options: --name "Store Name", --slug, --locale en, --instagram handle,
 * --rate INR=98, --photos N, --hero <watch folder>.
 *
 * Product photos are resized to 1200x1200 and written as actual WebP files,
 * preserving alpha transparency.
 * The original seller files are never changed.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync } from "node:fs";

import path from "node:path";
import sharp from "sharp";

import { parse_caption, sentence_case, type Collection, type Currency, type ParsedCaption } from "./lead_demo/caption";

import { brand_name } from "../app/[local]/(site)/lib/brand_name";

import type { DemoStorePiece, DemoStoreSource } from "../app/[local]/(site)/lib/storefront";

// =====================================================
// ARGUMENTS
// =====================================================

const args = process.argv.slice(2);

const flag = (name: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
};

const folder = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));

if (!folder || !existsSync(folder)) {
    console.error('Usage: npx tsx scripts/build-lead-demo.ts "<folder>" [--name "Store Name"] [--slug slug] [--locale en] [--instagram handle] [--rate INR=98] [--photos N]');

    process.exit(1);
}

const name = (flag("name") ?? path.basename(folder).replace(/[-_]+/g, " ")).trim().replace(/\b\p{L}/gu, (c) => c.toUpperCase());

const slug =
    flag("slug") ??
    name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

const locale = (flag("locale") ?? "en") as DemoStoreSource["locale"];

// =====================================================
// PHOTO LIMIT
// =====================================================

let max_photos = Infinity;

if (flag("photos") !== undefined) {
    const n = Number(flag("photos"));

    if (!Number.isInteger(n) || n < 1) {
        console.error(`--photos must be a whole number of at least 1 (got "${flag("photos")}"). Leave it out to use every photo.`);

        process.exit(1);
    }

    max_photos = n;
}

// =====================================================
// CURRENCY RATES
// =====================================================

const RATES: Record<Currency, number> = {
    EUR: 1,
    INR: 98,
    USD: 1.08,
    GBP: 0.85,
    TRY: 38,
    AED: 3.97,
};

for (const r of args.filter((_, i) => args[i - 1] == "--rate")) {
    const [cur, value] = r.split("=");

    if (cur in RATES && Number(value) > 0) {
        RATES[cur as Currency] = Number(value);
    }
}

// =====================================================
// OUTPUT
// =====================================================

const OUT = path.join("public", "demos", slug);

const site = (file: string) => `/demos/${slug}/${file}`;

mkdirSync(OUT, { recursive: true });

const report: string[] = [];

const note = (line: string) => report.push(line);

// =====================================================
// WATCH DATA
// =====================================================

const COLLECTION_NAMES: Record<Collection, string> = {
    diver: "Diver",
    gmt: "GMT",
    chronograph: "Chronograph",
    classic: "Classic",
    sport: "Sport",
};

const SIZED = /^(Datejust|Day-Date|Yacht-Master|Oyster Perpetual|Constellation)$/;

const PROPER = [
    "Rolex",
    "Omega",
    "Panerai",
    "Cartier",
    "Tudor",
    "IWC",
    "Hublot",
    "Breitling",
    "Patek Philippe",
    "Audemars Piguet",
    "Seiko",
    "Fossil",
    "Aigner",
    "Bell & Ross",
    "TAG Heuer",
    "Longines",
    "Tissot",
    "Citizen",
    "Casio",
    "Oris",
    "Rado",
    "Zenith",
    "Hamilton",
    "Grand Seiko",
    "Jaeger-LeCoultre",
    "Vacheron Constantin",
    "Richard Mille",
    "Blancpain",
    "Breguet",
    "Nomos",
    "Mido",
    "Orient",
    "Cerachrom",
    "Rolesor",
    "Everose",
    "Oyster",
    "Jubilee",
    "Oysterflex",
    "Luminor",
    "Marina",
    "Submariner",
    "Daytona",
    "Datejust",
    "GMT-Master II",
    "Sky-Dweller",
    "Yacht-Master",
    "Constellation",
    "Co-Axial",
    "Tank",
];

// =====================================================
// BRAND DETECTION
// =====================================================

const BRAND_PATTERNS: {
    brand: string;
    pattern: RegExp;
}[] = [
    { brand: "patek-philippe", pattern: /\bpatek\s+philippe\b/i },
    { brand: "audemars-piguet", pattern: /\baud(e)?mars\s+piguet\b/i },
    { brand: "bell-ross", pattern: /\bbell\s*(?:&|and)\s*ross\b/i },
    { brand: "tag-heuer", pattern: /\btag\s*heuer\b/i },
    { brand: "jaeger-lecoultre", pattern: /\bjaeger[-\s]lecoultre\b/i },
    { brand: "vacheron-constantin", pattern: /\bvacheron\s+constantin\b/i },
    { brand: "richard-mille", pattern: /\brichard\s+mille\b/i },
    { brand: "grand-seiko", pattern: /\bgrand\s+seiko\b/i },
    { brand: "rolex", pattern: /\brolex\b/i },
    { brand: "omega", pattern: /\bomega\b/i },
    { brand: "panerai", pattern: /\bpanerai\b/i },
    { brand: "cartier", pattern: /\bcartier\b/i },
    { brand: "tudor", pattern: /\btudor\b/i },
    { brand: "iwc", pattern: /\biwc\b/i },
    { brand: "hublot", pattern: /\bhublot\b/i },
    { brand: "breitling", pattern: /\bbreitling\b/i },
    { brand: "seiko", pattern: /\bseiko\b/i },
    { brand: "fossil", pattern: /\bfossil\b/i },
    { brand: "aigner", pattern: /\baigner\b/i },
    { brand: "longines", pattern: /\blongines\b/i },
    { brand: "tissot", pattern: /\btissot\b/i },
    { brand: "citizen", pattern: /\bcitizen\b/i },
    { brand: "casio", pattern: /\bcasio\b/i },
    { brand: "oris", pattern: /\boris\b/i },
    { brand: "rado", pattern: /\brado\b/i },
    { brand: "zenith", pattern: /\bzenith\b/i },
    { brand: "hamilton", pattern: /\bhamilton\b/i },
    { brand: "blancpain", pattern: /\bblancpain\b/i },
    { brand: "breguet", pattern: /\bbreguet\b/i },
    { brand: "nomos", pattern: /\bnomos\b/i },
    { brand: "mido", pattern: /\bmido\b/i },
    { brand: "orient", pattern: /\borient\b/i },
];

// =====================================================
// CAPTION NORMALIZATION
// =====================================================

function normalise_caption_heading(value: string): string {
    return value
        .normalize("NFKC")
        .replace(/\p{Extended_Pictographic}|\u{FE0F}|\u{200D}|[\u{1F1E6}-\u{1F1FF}]/gu, "")
        .replace(/[*_]+/g, "")
        .replace(/[–—]/g, "-")
        .replace(/^[^\p{L}\p{N}]+/gmu, "")
        .replace(/[ \t]+/g, " ")
        .trim();
}

// =====================================================
// VALIDATION HELPERS
// =====================================================

function safe_model_name(value: string | undefined): string | undefined {
    if (!value) return undefined;

    const cleaned = normalise_caption_heading(value)
        .replace(/[.;,\s]+$/, "")
        .trim();

    if (!cleaned || cleaned.length > 64 || cleaned.split(/\s+/).length > 7) {
        return undefined;
    }

    if (/[.!?;|]/.test(cleaned)) return undefined;

    if (/\b(?:not[\s-]*found|not[\s-]*available|unknown|unidentified|n\s*\/\s*a|none|placeholder)\b/i.test(cleaned)) {
        return undefined;
    }

    if (/^(?:model|reference|ref|unknown)\b/i.test(cleaned)) {
        return undefined;
    }

    return cleaned;
}

function safe_reference(value: string | undefined): string | undefined {
    if (!value) return undefined;

    const cleaned = value.trim().toUpperCase();

    if (cleaned.length < 4 || cleaned.length > 32 || !/\d/.test(cleaned)) {
        return undefined;
    }

    if (!/^[A-Z0-9][A-Z0-9./-]*$/.test(cleaned)) {
        return undefined;
    }

    if (/NOT[\s-]*FOUND|NOT[\s-]*AVAILABLE|UNKNOWN|UNAVAILABLE|MODEL[\s-]*NOT/.test(cleaned)) {
        return undefined;
    }

    return cleaned;
}

function slug_part(value: string): string {
    return value
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

// =====================================================
// BRAND HELPERS
// =====================================================

function detect_brand_in_heading(heading: string): string | undefined {
    const normalized = normalise_caption_heading(heading);

    const matches = BRAND_PATTERNS.flatMap(({ brand, pattern }) => {
        const match = pattern.exec(normalized);

        return match
            ? [
                  {
                      brand,
                      index: match.index,
                      length: match[0].length,
                  },
              ]
            : [];
    }).sort((a, b) => a.index - b.index || b.length - a.length);

    return matches[0]?.brand;
}

function brand_label(brand: string): string {
    if (brand === "unbranded") return "Unbranded";

    try {
        return brand_name(brand) || brand.replace(/[-_]+/g, " ").replace(/\b\p{L}/gu, (c) => c.toUpperCase());
    } catch {
        return brand.replace(/[-_]+/g, " ").replace(/\b\p{L}/gu, (c) => c.toUpperCase());
    }
}

// =====================================================
// WATCH FAMILY DETECTION
// =====================================================

function family_from_heading(heading: string): string | undefined {
    const normalized = normalise_caption_heading(heading);

    const families: [RegExp, string][] = [
        [/\bland[\s-]*dweller\b/i, "Land-Dweller"],
        [/\bgondolo\b/i, "Gondolo"],
        [/\bworld[\s-]*time\b/i, "World Time"],
        [/\btwenty[~\s-]*4\b/i, "Twenty~4"],
        [/\btonda(?:\s+pf)?\b/i, "Tonda PF"],
        [/\bskeleton\b/i, "Skeleton Automatic"],
        [/\bsamurai\b/i, "Diver Samurai"],
        [/\bdiver\b[^\n]*(?:skx007|skxa53)|\bskx007\b|\bskxa53\b/i, "Diver SKX"],
        [/\bbullet\b/i, "Diver Bullet"],
        [/\bpogue\b/i, "Chronograph Pogue"],
        [/\bspork\b/i, "Spork"],
        [/\bbari\b/i, "Bari Chronograph"],
        [/\bbrv123\b/i, "BRV123"],
        [/\baquaracer\b/i, "Aquaracer Chronograph"],
        [/\bgmt[- ]?master\b/i, "GMT-Master II"],
        [/\bday[- ]?tona\b/i, "Daytona"],
        [/\bday[- ]?date\b/i, "Day-Date"],
        [/\bdatejust\b/i, "Datejust"],
        [/\bsubmariner\b/i, "Submariner"],
        [/\byacht[- ]?master\b/i, "Yacht-Master"],
        [/\bsky[- ]?dweller\b/i, "Sky-Dweller"],
        [/\bspeedmaster\b/i, "Speedmaster"],
        [/\bseamaster\b/i, "Seamaster"],
        [/\bconstellation\b/i, "Constellation"],
        [/\btank\b/i, "Tank"],
        [/\bsantos\b/i, "Santos"],
        [/\bnavitimer\b/i, "Navitimer"],
    ];

    for (const [pattern, family] of families) {
        if (pattern.test(normalized)) return family;
    }

    return undefined;
}

// =====================================================
// PREVIOUS CONFIG
// =====================================================

const previous: DemoStoreSource | null = existsSync(`demos/${slug}.json`) ? JSON.parse(readFileSync(`demos/${slug}.json`, "utf8")) : null;

type Built = {
    piece: DemoStorePiece<string>;
    caption: ParsedCaption;
    dir: string;
    first_photo: string;
};

// =====================================================
// WATCH DIRECTORIES
// =====================================================

const dirs = readdirSync(folder, {
    withFileTypes: true,
})
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name)
    .sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));

// =====================================================
// PHOTO DISCOVERY
// =====================================================

const photos_by_dir = new Map<string, string[]>();

const folders_without_photos: string[] = [];

for (const dir of dirs) {
    const photos = readdirSync(path.join(folder, dir))
        .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        .sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));

    photos_by_dir.set(dir, photos);

    if (!photos.length) {
        folders_without_photos.push(dir);
    }
}

if (folders_without_photos.length) {
    console.error(`Cannot build every product: these folders contain no .jpg/.jpeg/.png/.webp photos: ${folders_without_photos.join(", ")}`);

    console.error("Add at least one product photo to each folder and run the command again. No folders were silently skipped.");

    process.exit(1);
}

// =====================================================
// CAPTIONS
// =====================================================

const raw_captions = dirs.map((d) => (existsSync(path.join(folder, d, "caption.txt")) ? readFileSync(path.join(folder, d, "caption.txt"), "utf8") : ""));

const captions = dirs.map((_, i) => {
    const raw = raw_captions[i];

    const parsed = raw.trim() ? parse_caption(raw) : ({} as ParsedCaption);

    const first_paragraph = raw.split(/\r?\n\s*\r?\n/, 1)[0] ?? "";

    const heading = normalise_caption_heading(first_paragraph || raw.split(/\r?\n/).slice(0, 5).join("\n"));

    const brand = detect_brand_in_heading(heading) ?? (parsed.brand || "unbranded");

    const family = family_from_heading(heading) ?? safe_model_name(parsed.family) ?? "Watch";

    const collection = /\b(diver|submariner|seamaster|aquaracer)\b/i.test(`${heading} ${family}`) ? "diver" : /\b(chronograph|chrono|pogue|bari)\b/i.test(`${heading} ${family}`) ? "chronograph" : (parsed.collection ?? "classic");

    return {
        ...parsed,
        brand,
        family,
        collection,
        sentences: Array.isArray(parsed.sentences) ? parsed.sentences : [],
        extras: Array.isArray(parsed.extras) ? parsed.extras : [],
    } as ParsedCaption;
});

const most_common = (values: (string | undefined)[]) =>
    Object.entries(
        values.filter(Boolean).reduce<Record<string, number>>(
            (n, v) => ({
                ...n,
                [v!]: (n[v!] ?? 0) + 1,
            }),
            {},
        ),
    ).sort((a, b) => b[1] - a[1])[0]?.[0];

const city = most_common(captions.map((c) => c?.city));

const whatsapp = most_common(captions.map((c) => c?.whatsapp));

// =====================================================
// BUILD WATCH PRODUCTS
// =====================================================

const used_slugs = new Set<string>();

const built: Built[] = [];

for (const [i, dir] of dirs.entries()) {
    const caption = captions[i];

    const photos = photos_by_dir.get(dir)!;

    if (!raw_captions[i].trim()) {
        note(`• ${dir}: no caption.txt; generated a safe fallback product entry`);
    } else if (caption.brand === "unbranded") {
        note(`• ${dir}: no recognizable brand in the product heading; generated as Unbranded`);
    }

    const brand = caption.brand ?? "unbranded";

    const family = caption.family ?? "Watch";

    const model = [family, SIZED.test(family) && caption.size_mm ? caption.size_mm : "", caption.nickname ? `“${caption.nickname}”` : ""].filter(Boolean).join(" ");

    const collection = caption.collection ?? "classic";

    // Slugs are built only from validated identifiers.
    const slug_family = safe_model_name(family) ?? "Watch";

    const slug_reference = safe_reference(caption.reference) ?? `item-${dir}`;

    let piece_slug = [brand, slug_family, slug_reference].map(slug_part).filter(Boolean).join("-");

    while (used_slugs.has(piece_slug)) {
        piece_slug += `-${slug_part(dir)}`;
    }

    used_slugs.add(piece_slug);

    // Preserve manually locked products.
    const locked = previous?.pieces.find((p) => p.slug == piece_slug && p.locked);

    if (locked) {
        built.push({
            dir,
            caption,
            first_photo: path.join(folder, dir, photos[0]),
            piece: locked as DemoStorePiece<string>,
        });

        note(`✓ ${dir.padStart(2)} ${brand_label(brand)} ${locked.model}: locked, kept from the config (its images were NOT rebuilt)`);

        continue;
    }

    // Technical details explicitly provided by the caption.
    const details: Record<string, string | number | boolean> = {
        ...(caption.reference ? { reference: caption.reference } : {}),
        ...(caption.year ? { year: caption.year } : {}),
        ...(caption.movement ? { movement: caption.movement } : {}),
        ...(caption.material ? { caseMaterial: caption.material } : {}),
        ...(caption.size_mm ? { caseDiameterMm: caption.size_mm } : {}),
        ...(caption.dial ? { dial: caption.dial } : {}),
        ...(caption.bezel ? { bezel: caption.bezel } : {}),
        ...(caption.bracelet ? { braceletMaterial: caption.bracelet } : {}),
        ...(caption.is_new !== undefined
            ? {
                  condition: caption.is_new ? "New" : "Pre-Owned",
              }
            : {}),
        ...(caption.box !== undefined ? { box: caption.box } : {}),
        ...(caption.papers !== undefined ? { papers: caption.papers } : {}),
    };

    // =================================================
    // PRICE
    // =================================================

    const kept = previous?.pieces.find((p) => p.slug == piece_slug)?.price;

    let price: number | undefined;

    let price_note: string;

    const eur = (p: { amount: number; currency: Currency }) => Math.round(p.amount / RATES[p.currency] / 50) * 50;

    if (caption.price) {
        price = eur(caption.price);

        price_note = `price from the caption (${caption.price.amount.toLocaleString("en-IN")} ${caption.price.currency})`;
    } else if (kept) {
        price = kept;
        price_note = "price kept from the config";
    } else if (caption.retail) {
        price = Math.round((eur(caption.retail) * 0.92) / 50) * 50;

        price_note = `price ESTIMATED at 92% of retail (${caption.retail.amount.toLocaleString("en-IN")} ${caption.retail.currency})`;
    } else {
        price_note = 'NO PRICE: add one to the config (or it shows "price on request" and cannot be bought)';
    }

    // =================================================
    // DESCRIPTION
    // =================================================

    const proper = [brand_label(brand), ...PROPER, ...(caption.nickname ? [caption.nickname] : [])];

    const lead = caption.sentences.map((s) => sentence_case(s, proper).replace(/[.!]*$/, ".")).join(" ") || `${brand_label(brand)} ${family}.`;

    const technical = [
        caption.reference ? `Reference ${caption.reference}` : "",
        caption.year ? `Year ${caption.year}` : "",
        caption.movement ? `${caption.movement} movement` : "",
        caption.material ? `${caption.material} case` : "",
        caption.size_mm ? `${caption.size_mm} mm case` : "",
        caption.dial ? `${caption.dial} dial` : "",
        caption.bezel ? `${caption.bezel} bezel` : "",
        caption.bracelet ? caption.bracelet : "",
    ].filter(Boolean);

    const specification_line = technical.length ? `${technical.join(" · ")}.` : "";

    const scope = caption.box && caption.papers ? "Includes the box and papers." : caption.box ? "Includes the box." : caption.papers ? "Includes the papers." : "";

    const condition = caption.condition_score ? `Condition ${caption.condition_score}/10${caption.condition_note ? ` (${caption.condition_note})` : ""}.` : caption.is_new ? "Unworn." : "";

    const extras = caption.extras.length ? `With ${caption.extras.join(", ")}.` : "";

    const description = [lead, specification_line, scope, condition, extras].filter(Boolean).join(" ").replace(/\s+/g, " ");

    // =================================================
    // PRODUCT PHOTOS
    // =================================================

    // IMPORTANT:
    // The product output filename is .webp AND the actual encoder is WebP.
    // WebP supports alpha transparency; JPEG does not.
    const square = (src: string, out: string) =>
        sharp(src)
            .rotate()
            .resize(1200, 1200, {
                fit: "cover",
                position: "centre",
                withoutEnlargement: true,
            })
            .withIccProfile("srgb")
            .webp({
                quality: 90,
                alphaQuality: 100,
                effort: 5,
            })
            .toFile(out);

    const selected = photos.slice(0, max_photos);

    const photo_urls: string[] = [];

    for (const [j, photo] of selected.entries()) {
        const file = j === 0 ? `watch-${dir}.webp` : `watch-${dir}-${j + 1}.webp`;

        await square(path.join(folder, dir, photo), path.join(OUT, file));

        photo_urls.push(site(file));
    }

    if (selected.length < photos.length) {
        note(`• ${dir}: used ${selected.length} of ${photos.length} photos (--photos ${max_photos})`);
    }

    built.push({
        dir,
        caption,
        first_photo: path.join(folder, dir, photos[0]),
        piece: {
            slug: piece_slug,
            brand,
            model,
            ...(price ? { price } : { price: 99999 }),
            description,
            images: photo_urls,
            collection,
            ...(caption.dial ? { dial: caption.dial } : {}),
            details,
        },
    });

    note(`✓ ${dir.padStart(2)} ${brand_label(brand)} ${model}${caption.reference ? ` (${caption.reference})` : ""}: ${photo_urls.length} photo${photo_urls.length == 1 ? "" : "s"}, ${price_note}`);
}

// =====================================================
// BUILD INTEGRITY
// =====================================================

if (built.length !== dirs.length) {
    console.error(`Build integrity check failed: found ${dirs.length} product folders but generated ${built.length} products. Refusing to continue with an incomplete demo.`);

    process.exit(1);
}

if (!built.length) {
    console.error("No watch folders with product photos were found.");

    process.exit(1);
}

// =====================================================
// LOGO, ICON, FAVICON, ACCENT
// =====================================================

const find = (base: string) => ["png", "jpg", "jpeg", "webp"].map((e) => path.join(folder, `${base}.${e}`)).find(existsSync);

/**
 * The logo with its plain white background made transparent.
 */
async function cut_out(file: string): Promise<ReturnType<typeof sharp>> {
    const { data, info } = await sharp(file).rotate().ensureAlpha().raw().toBuffer({
        resolveWithObject: true,
    });

    const { width, height } = info;

    const has_alpha = (await sharp(file).metadata()).hasAlpha;

    if (!has_alpha) {
        const white = (i: number) => data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232;

        const seen = new Uint8Array(width * height);

        const stack: number[] = [];

        for (let x = 0; x < width; x++) {
            stack.push(x, (height - 1) * width + x);
        }

        for (let y = 0; y < height; y++) {
            stack.push(y * width, y * width + width - 1);
        }

        while (stack.length) {
            const p = stack.pop()!;

            if (seen[p] || !white(p * 4)) continue;

            seen[p] = 1;

            data[p * 4 + 3] = 0;

            const x = p % width;

            if (x > 0) stack.push(p - 1);
            if (x < width - 1) stack.push(p + 1);
            if (p >= width) stack.push(p - width);

            if (p < width * (height - 1)) {
                stack.push(p + width);
            }
        }
    }

    const png = await sharp(data, {
        raw: {
            width,
            height,
            channels: 4,
        },
    })
        .png()
        .toBuffer();

    return sharp(png).trim({
        threshold: 1,
    });
}

async function save_logo(source: string, out: string, width: number) {
    const info = await (
        await cut_out(source)
    )
        .resize({
            width,
            kernel: "lanczos3",
            withoutEnlargement: true,
        })
        .png({
            compressionLevel: 9,
        })
        .toFile(path.join(OUT, out));

    return {
        src: site(out),
        width: info.width,
        height: info.height,
    };
}

const logo_file = find("logo");

if (!logo_file) {
    console.error(`${folder}/logo.(png|jpg) is needed.`);
    process.exit(1);
}

// const logo = await save_logo(logo_file, "logo.png", 440);

// const logo_icon = await save_logo(find("logo_no_text") ?? logo_file, "logo-icon.png", 192);

// const horizontal_file = find("logo_horizontal");

// const logo_horizontal = horizontal_file ? await save_logo(horizontal_file, "logo-horizontal.png", 480) : undefined;

if (!find("logo_no_text")) {
    note("• No logo_no_text: the full logo is used as the icon too (phones' header).");
}

// let favicon: string;
// if (existsSync(path.join(folder, "favicon.ico"))) {
//     copyFileSync(path.join(folder, "favicon.ico"), path.join(OUT, "favicon.ico"));
//     favicon = site("favicon.ico");
// } else {
//     await sharp(path.join(OUT, "logo-icon.png"))
//         .resize(64, 64, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
//         .png()
//         .toFile(path.join(OUT, "favicon.png"));
//     favicon = site("favicon.png");
// }

// =====================================================
// BRAND ACCENT
// =====================================================

async function accent_of(file: string): Promise<string | undefined> {
    return "#d1ac6b";
    const { data } = await sharp(file)
        .resize(120, 120, {
            fit: "inside",
        })
        .ensureAlpha()
        .raw()
        .toBuffer({
            resolveWithObject: true,
        });

    const buckets = new Map<
        number,
        {
            n: number;
            r: number;
            g: number;
            b: number;
        }
    >();

    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 200) continue;

        const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);

        const l = (max + min) / 2;
        const d = max - min;

        const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

        if (s < 0.4 || l < 0.45 || l > 0.8) {
            continue;
        }

        const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;

        const key = Math.floor(h * 2);

        const bucket = buckets.get(key) ?? {
            n: 0,
            r: 0,
            g: 0,
            b: 0,
        };

        buckets.set(key, {
            n: bucket.n + 1,
            r: bucket.r + data[i],
            g: bucket.g + data[i + 1],
            b: bucket.b + data[i + 2],
        });
    }

    const top = [...buckets.values()].sort((a, b) => b.n - a.n)[0];

    if (!top || top.n < 30) {
        return undefined;
    }

    return (
        "#" +
        [top.r, top.g, top.b]
            .map((v) =>
                Math.round(v / top.n)
                    .toString(16)
                    .padStart(2, "0"),
            )
            .join("")
            .toUpperCase()
    );
}

const accent = await accent_of(path.join(OUT, "logo.png"));

// =====================================================
// HERO, BANNERS, TRADE-IN BACKGROUND
// =====================================================

const brightness = await Promise.all(
    built.map(async (b) => ({
        b,
        mean: (await sharp(b.first_photo).greyscale().stats()).channels[0].mean,
    })),
);

const by_dark = [...brightness].sort((a, b) => a.mean - b.mean).map((x) => x.b);

const hero_choice = built.find((b) => b.dir == flag("hero"));

if (hero_choice) {
    by_dark.splice(by_dark.indexOf(hero_choice), 1);

    by_dark.unshift(hero_choice);
}

// Hero/banner images intentionally remain JPEG.
const crop = (b: Built, out: string, w: number, h: number) =>
    sharp(b.first_photo)
        .rotate()
        .resize(w, h, {
            fit: "cover",
            position: "attention",
        })
        .withIccProfile("srgb")
        .jpeg({
            quality: 80,
            mozjpeg: true,
            progressive: true,
        })
        .toFile(path.join(OUT, out));

await crop(by_dark[0], "hero-desktop.jpg", 1920, 1200);

await crop(by_dark[0], "hero-poster.jpg", 1080, 1350);

await crop(by_dark[1 % by_dark.length], "banner-dark.jpg", 1600, 500);

await crop(by_dark[by_dark.length - 1], "banner-light.jpg", 1600, 500);

await crop(by_dark[2 % by_dark.length], "trade.jpg", 1600, 900);

let video: string | undefined;

if (existsSync(path.join(folder, "hero_vid.mp4"))) {
    copyFileSync(path.join(folder, "hero_vid.mp4"), path.join(OUT, "hero.mp4"));

    video = site("hero.mp4");

    note("• hero_vid.mp4 is copied as it is: trim it and compress it (a few MB) before deploying.");
}

// =====================================================
// COLLECTIONS AND STORE CONFIG
// =====================================================

const counts = built.reduce<Record<string, Built[]>>(
    (n, b) => ({
        ...n,
        [b.piece.collection!]: [...(n[b.piece.collection!] ?? []), b],
    }),
    {},
);

const collections = Object.entries(counts)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([key, list]) => ({
        key,
        name: COLLECTION_NAMES[key as Collection],
        image: list[0].piece.images[0],
    }));

const brands = [...new Set(built.map((b) => brand_label(b.piece.brand)))];

const brand_list = brands.length > 1 ? `${brands.slice(0, -1).join(", ")} and ${brands.at(-1)}` : brands[0];

const COUNTRIES: Record<string, string> = {
    mumbai: "India",
    delhi: "India",
    "new delhi": "India",
    bangalore: "India",
    bengaluru: "India",
    hyderabad: "India",
    chennai: "India",
    kolkata: "India",
    pune: "India",
    ahmedabad: "India",
    dubai: "United Arab Emirates",
    "abu dhabi": "United Arab Emirates",
    istanbul: "Türkiye",
    i̇stanbul: "Türkiye",
    london: "United Kingdom",
    paris: "France",
    berlin: "Germany",
    munich: "Germany",
    milan: "Italy",
    madrid: "Spain",
    "hong kong": "Hong Kong",
    singapore: "Singapore",
    "new york": "United States",
};

const where = city ? ` in ${city}` : "";

// =====================================================
// FINAL CONFIG
// =====================================================

const config: DemoStoreSource = {
    slug,
    locale,
    name,

    ...(flag("instagram")
        ? {
              instagram: flag("instagram")!.replace(/^@/, ""),
          }
        : previous?.instagram
          ? {
                instagram: previous.instagram,
            }
          : {}),

    ...(whatsapp ? { whatsapp } : {}),
    ...(accent ? { accent } : {}),

    label: `Private demo · Prepared for ${name} · Payments in test mode`,

    footer_note: `This page is a private demo prepared for ${name}. Payments are in test mode; no real payment is taken.`,

    description: `${name}: pre-owned luxury watches${where}. ${brand_list}.`,

    logo: {
        src: "/logo.svg",
        width: 367,
        height: 312,
    },

    logo_icon: {
        src: "/logo_simple.svg",
        width: 192,
        height: 163,
    },

    // ...(logo_horizontal ? { logo_horizontal } : {}),

    favicon: "/favicon.ico",

    hero: {
        title: name.toUpperCase(),
        subtitle: `Pre-owned luxury watches${where}`,
        poster: "/custom_banner.webp",
        desktop_image: "/custom_banner.webp",
        ...(video ? { video } : {}),
    },

    new_arrivals: {
        heading: "New Arrivals",
        subtext: "The latest watches to join our collection.",
    },

    brands_subtext: "Our selection from the world's leading watchmakers.",

    collections: {
        heading: "Collections",
        subtext: "Explore our watches by collection.",
        items: collections,
    },

    trade_image: "/custom_banner2.webp",

    banner: {
        light: site("banner-light.jpg"),
        dark: site("banner-dark.jpg"),
    },

    store: {
        address: {
            street: "",
            postcode: "",
            city: city ?? "",
            country: city ? (COUNTRIES[city.toLowerCase()] ?? "") : "",
        },

        opening_hours: {
            monday: "11:00 – 20:00",
            tuesday: "11:00 – 20:00",
            wednesday: "11:00 – 20:00",
            thursday: "11:00 – 20:00",
            friday: "11:00 – 20:00",
            saturday: "11:00 – 20:00",
            sunday: "",
        },

        about: `${name} is a ${city ? `${city}-based ` : ""}dealer of pre-owned luxury watches. Every watch is inspected before it is offered: authenticity, movement and condition are checked one by one, and most come as full sets with box and papers.\n\nWe specialise in ${brand_list}, and we can help you find a specific model.`,
    },

    pieces: built.map((b) => b.piece),
};

// =====================================================
// WRITE CONFIG
// =====================================================

writeFileSync(`demos/${slug}.json`, JSON.stringify(config, null, 4) + "\n");

// =====================================================
// REPORT
// =====================================================

console.log(`\n${name} → demos/${slug}.json and ${OUT}/ (${built.length} watches)`);

console.log(`City: ${city ?? "none found"} · WhatsApp: ${whatsapp ?? "none found"} · Instagram: ${config.instagram ?? "none (add --instagram handle)"} · Accent: ${accent ?? "store gold"}`);

console.log(`Collections: ${collections.map((c) => `${c.name} (${counts[c.key].length})`).join(", ")}\n`);

for (const line of report) {
    console.log(line);
}

console.log(
    `\nCheck the watches above (titles, photo counts and prices), then import:\n  npx tsx --conditions=react-server scripts/create-demo.ts demos/${slug}.json   (local database; add --production for the live one)\nPreview: /${locale}/${slug}`,
);
