/*
 * Reads a seller's Instagram caption ("ROLEX SUBMARINER DATE 41MM … REF. NO.:- 126610LV … FULL SET – 2023
 * … CONDITION:- 9.5/10 … PRICE:- 1,75,000/- … 📍 MUMBAI") into product fields. Captions are free
 * text: everything is a best guess, reported by scripts/build-lead-demo.ts for a human to check.
 */

export type Currency = "INR" | "EUR" | "USD" | "GBP" | "TRY" | "AED";

export interface ParsedCaption {
    brand?: string;
    /** Model family ("Submariner Date", "Datejust 41"), with a nickname if the caption gives one. */
    model?: string;
    family?: string;
    collection?: Collection;
    nickname?: string;
    reference?: string;
    size_mm?: number;
    year?: number;
    material?: string;
    dial?: string;
    bezel?: string;
    bracelet?: string;
    movement?: "Automatic" | "Manual" | "Quartz";
    box?: boolean;
    papers?: boolean;
    condition_score?: number;
    condition_note?: string;
    is_new?: boolean;
    price?: { amount: number; currency: Currency };
    retail?: { amount: number; currency: Currency };
    extras: string[];
    city?: string;
    whatsapp?: string;
    /** The caption's own descriptive sentences (not its field lines or calls to action). */
    sentences: string[];
}

/** Brand: how it is written in captions (regex) → store spelling (lowercase, like the catalogue). */
const BRANDS: [RegExp, string][] = [
    [/\baudemars\s*piguet\b|\bAP\s+ROYAL\b/i, "audemars piguet"],
    [/\bf\.?\s*p\.?\s*journe\b/i, "f.p. journe"],
    [/\benicar\b/i, "enicar"],
    [/\bvan\s*cleef\s*(?:&|and)\s*arpels\b/i, "van cleef & arpels"],
    [/\bvacheron\s*constantin\b/i, "vacheron constantin"],
    [/\bjaeger[\s-]*le\s*coultre\b/i, "jaeger-lecoultre"],
    [/\bpatek(?:\s*philippe)?\b/i, "patek philippe"],
    [/\brichard\s*mille\b/i, "richard mille"],
    [/\ba\.?\s*lange\b/i, "a. lange & söhne"],
    [/\btag\s*heuer\b/i, "tag heuer"],
    [/\bheuer\b/i, "heuer"],
    [/\bgrand\s*seiko\b/i, "grand seiko"],
    [/\bulysse\s*nardin\b/i, "ulysse nardin"],
    [/\bfranck\s*muller\b/i, "franck muller"],
    [/\bgirard[\s-]*perregaux\b/i, "girard-perregaux"],
    [/\bbell\s*(?:&|and)\s*ross\b/i, "bell & ross"],
    [/\blacloche(?:\s+paris)?\b/i, "lacloche paris"],
    [/\bdelaneau\b/i, "delaneau"],
    [/\brodania\b/i, "rodania"],
    [/\bfossil\b/i, "fossil"],
    [/\bseiko\b/i, "seiko"],
    [/\baigner\b/i, "aigner"],
    [/\bglycine\b/i, "glycine"],
    [/\brolex\b/i, "rolex"],
    [/\bomega\b/i, "omega"],
    [/\bpanerai\b/i, "panerai"],
    [/\bcartier\b/i, "cartier"],
    [/\btudor\b/i, "tudor"],
    [/\biwc\b/i, "iwc"],
    [/\bhublot\b/i, "hublot"],
    [/\bbreitling\b/i, "breitling"],
    [/\bbreguet\b/i, "breguet"],
    [/\bzenith\b/i, "zenith"],
    [/\blongines\b/i, "longines"],
    [/\bchopard\b/i, "chopard"],
    [/\bbvlgari\b|\bbulgari\b/i, "bvlgari"],
    [/\bblancpain\b/i, "blancpain"],
    [/\bparmigiani(?:\s+fleurier)?\b/i, "parmigiani fleurier"],
];

/** Prefer the explicit Brand field so a strap/accessory mention cannot mislabel the watch. */
function canonical_brand(value: string): string {
    const cleaned = value.replace(/[.\s]+$/, "").trim();
    return BRANDS.find(([rx]) => rx.test(cleaned))?.[1] ?? cleaned.toLowerCase().replace(/\s+/g, " ");
}

/** Pick the brand mentioned first, not the first entry in the brand dictionary. */
function brand_in_text(value: string): string | undefined {
    const matches = BRANDS.flatMap(([pattern, brand]) => {
        const match = pattern.exec(value);
        return match ? [{ brand, index: match.index, length: match[0].length }] : [];
    }).sort((a, b) => a.index - b.index || b.length - a.length);
    return matches[0]?.brand;
}

/** Remove decorative symbols before a field label without stripping currency signs. */
function plain_line(value: string): string {
    return value.replace(/^[^\p{L}\p{N}₹€£$₺฿]+/u, "").trim();
}

/** A reference-like Model field is a reference number, not the watch's display model. */
function model_reference(lines: string[]): string | undefined {
    for (const source of lines) {
        const line = plain_line(source);
        const field = line.match(/^model\s*[-:]\s*(.+)$/i);
        if (!field) continue;
        const value = field[1].trim();
        const code = value.match(/^([A-Z]{0,5}\d[A-Z0-9./-]{2,})(?=\s|$|[“”"'])/i);
        if (code) return code[1].replace(/[.-]+$/, "").toUpperCase();
    }
    return undefined;
}

/** Read a human-readable Model field, but reject placeholders and reference codes. */
function explicit_model(lines: string[]): string | undefined {
    for (const source of lines) {
        const line = plain_line(source);
        const field = line.match(/^model\s*[-:]\s*(.+)$/i);
        if (!field) continue;
        const value = field[1].replace(/[.;,\s]+$/, "").trim();
        if (!value || value.length > 72 || /[.!?;]/.test(value)) return undefined;
        if (/\b(?:not[\s-]*found|not[\s-]*available|unknown|unidentified|n\s*\/\s*a|none)\b/i.test(value)) return undefined;
        if (/^[A-Z]{0,5}\d[A-Z0-9./-]{2,}(?:\s|$)/i.test(value)) return undefined;
        return value;
    }
    return undefined;
}

/** Parse a clearly labelled amount only; never mistake a reference or case size for a price. */
function amount_after_label(tail: string): number | undefined {
    const value = tail.replace(/^\s*(?::\s*)?-?\s*/, "");
    const match = value.match(/^(?:(?:₹|€|£|\$|₺|฿|RM|MYR|INR|EUR|USD|GBP|TRY|AED|RS\.?)\s*)?(\d[\d,.]*)(?=\s*(?:\/-|\.|-|$|\||,))/i);
    return match ? amount(match[1]) : undefined;
}

/** Model families, longest first so "GMT-Master II" wins over "GMT". [regex, name, collection]. */
export type Collection = "diver" | "gmt" | "chronograph" | "classic" | "sport";
const FAMILIES: [RegExp, string, Collection][] = [
    [/chronom[èe]tre\s+[àa]\s+ré?sonance/i, "Chronomètre à Résonance", "classic"],
    [/chronom[èe]tre\s+[àa]\s+tourbillon/i, "Chronomètre à Tourbillon", "chronograph"],
    [/octa\s*chronographe|octa\s*chronograph/i, "Octa Chronographe", "chronograph"],
    [/sherpa\s*graph(?:\s*300)?/i, "Sherpa Graph 300", "chronograph"],
    [/perpetual\s+calendar\s+chronograph/i, "Perpetual Calendar Chronograph", "chronograph"],
    [/annual\s+calendar\s+chronograph/i, "Annual Calendar Chronograph", "chronograph"],
    [/portugieser\s+perpetual\s+calendar/i, "Portugieser Perpetual Calendar", "classic"],
    [/portugieser\s+chronograph/i, "Portugieser Chronograph", "chronograph"],
    [/\bcrash\b/i, "Crash", "classic"],
    [/\bcloche\b/i, "Cloche", "classic"],
    [/\btonneau\b/i, "Tonneau", "classic"],
    [/oyster\s*perpetual\s*date(?!just)/i, "Oyster Perpetual Date", "classic"],
    [/submariner\s*date/i, "Submariner Date", "diver"],
    [/submariner/i, "Submariner", "diver"],
    [/sea[\s-]*dweller/i, "Sea-Dweller", "diver"],
    [/gmt[\s-]*master\s*(ii|2)/i, "GMT-Master II", "gmt"],
    [/gmt[\s-]*master/i, "GMT-Master", "gmt"],
    [/sky[\s-]*dweller/i, "Sky-Dweller", "gmt"],
    [/land[\s-]*dweller/i, "Land-Dweller", "sport"],
    [/explorer\s*(ii|2)/i, "Explorer II", "gmt"],
    [/explorer/i, "Explorer", "sport"],
    [/daytona/i, "Cosmograph Daytona", "chronograph"],
    [/yacht[\s-]*master/i, "Yacht-Master", "sport"],
    [/day[\s-]*date/i, "Day-Date", "classic"],
    [/datejust/i, "Datejust", "classic"],
    [/oyster\s*perpetual/i, "Oyster Perpetual", "classic"],
    [/air[\s-]*king/i, "Air-King", "sport"],
    [/milgauss/i, "Milgauss", "sport"],
    [/cellini/i, "Cellini", "classic"],
    [/speedmaster/i, "Speedmaster", "chronograph"],
    [/seamaster/i, "Seamaster", "diver"],
    [/aqua\s*terra/i, "Seamaster Aqua Terra", "sport"],
    [/constellation/i, "Constellation", "classic"],
    [/de\s*ville/i, "De Ville", "classic"],
    [/luminor\s*marina/i, "Luminor Marina", "diver"],
    [/luminor\s*due/i, "Luminor Due", "classic"],
    [/luminor/i, "Luminor", "diver"],
    [/radiomir/i, "Radiomir", "classic"],
    [/submersible/i, "Submersible", "diver"],
    [/\bdiver\b/i, "Diver", "diver"],
    [/tank/i, "Tank", "classic"],
    [/santos[\s-]*dumont/i, "Santos-Dumont", "classic"],
    [/santos/i, "Santos", "sport"],
    [/ballon\s*bleu/i, "Ballon Bleu", "classic"],
    [/royal\s*oak\s*offshore/i, "Royal Oak Offshore", "chronograph"],
    [/royal\s*oak/i, "Royal Oak", "sport"],
    [/nautilus/i, "Nautilus", "sport"],
    [/aquanaut[\s-]*luce/i, "Aquanaut Luce", "sport"],
    [/aquanaut/i, "Aquanaut", "sport"],
    [/gondolo/i, "Gondolo", "classic"],
    [/world[\s-]*time/i, "World Time", "gmt"],
    [/twenty[~\s-]*4/i, "Twenty~4", "classic"],
    [/tonda(?:\s+pf)?/i, "Tonda PF", "classic"],
    [/calatrava/i, "Calatrava", "classic"],
    [/black\s*bay\s*chrono/i, "Black Bay Chrono", "chronograph"],
    [/black\s*bay/i, "Black Bay", "diver"],
    [/pelagos/i, "Pelagos", "diver"],
    [/portugieser|portuguese/i, "Portugieser", "classic"],
    [/big\s*bang/i, "Big Bang", "chronograph"],
    [/navitimer/i, "Navitimer", "chronograph"],
    [/\bchronograph\b|\bchrono\b/i, "Chronograph", "chronograph"],
];

/** Known nicknames (Rolex mostly), kept in quotes after the model. */
const NICKNAMES = ["starbucks", "kermit", "hulk", "batman", "batgirl", "pepsi", "sprite", "root beer", "bluesy", "zombie", "panda", "wimbledon", "smurf", "polar", "coke", "bruce wayne", "rootbeer"];

const DIAL_COLOURS = ["mother of pearl", "mint green", "blue-grey", "mop", "slate grey", "ice blue", "champagne", "chocolate", "sundust", "pistachio", "opaline", "olive", "salmon", "meteorite", "slate", "black", "blue", "white", "green", "silver", "grey", "gray", "brown", "pink", "red", "yellow", "gold"];

/** Emojis, markdown stars and the "‼️" kind of punctuation. */
function clean(text: string): string {
    return text
        .normalize("NFKC")
        .replace(/\p{Extended_Pictographic}|\u{FE0F}|\u{200D}|[\u{1F1E6}-\u{1F1FF}]/gu, "")
        .replace(/[*_]+/g, "")
        .replace(/[–—]/g, "-")
        .replace(/[ \t]+/g, " ");
}

/** "1,75,000/-", "₹3,50,000", "17,20,000" (Indian grouping), "€12.500", "$9,500" → number. */
function amount(raw: string): number | undefined {
    const digits = raw.replace(/[^\d.,]/g, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(/,/g, "");
    const n = Number(digits);
    return Number.isFinite(n) && n > 0 ? n : undefined;
}

function currency_of(line: string, fallback: Currency): Currency {
    if (/₹|\bINR\b|\bRS\.?\b|\/-/i.test(line)) return "INR";
    if (/€|\bEUR\b/i.test(line)) return "EUR";
    if (/£|\bGBP\b/i.test(line)) return "GBP";
    if (/₺|\bTL\b|\bTRY\b/i.test(line)) return "TRY";
    if (/\bAED\b|\bDHS?\b/i.test(line)) return "AED";
    if (/\$|\bUSD\b/i.test(line)) return "USD";
    return fallback;
}

/** "BLACK DIAL" → "Black", "SLATE GREY DIAL" → "Slate Grey". */
function title_case(s: string): string {
    return s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, sep: string, c: string) => sep + c.toUpperCase());
}

/** All-caps caption text as a normal sentence ("THE ICONIC ROLEX …" → "The iconic Rolex …"). */
export function sentence_case(s: string, proper: string[]): string {
    const lower = s.trim().toLowerCase();
    let out = lower.charAt(0).toUpperCase() + lower.slice(1);
    for (const word of proper) out = out.replace(new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").toLowerCase()}\\b`, "g"), word);
    return out.replace(/\s+([.,!?])/g, "$1").replace(/(\d)mm\b/gi, "$1 mm");
}

const FIELD_LINE = /:-|:\s|^\s*(ref|size|condition|price|mrp|retail|movement)\b/i;
/** Short structured attribute rows should become specs, not prose descriptions. */
const SHORT_SPEC_LINE = /\b(?:dial|bezel|bracelet|strap|case|hour markers|numerals|sub-dials?|display|indication)\b/i;
const CALL_TO_ACTION = /\b(dm|whatsapp|wa\.me|feel free|shipping|deal|steal|query|queries|details|negotiable|contact|call|price)\b/i;

export function parse_caption(raw: string, default_currency: Currency = "INR"): ParsedCaption {
    const text = clean(raw);
    const lines = text.split(/\r?\n/).map((line) => plain_line(line)).filter(Boolean);
    const upper = text.toUpperCase();
    const out: ParsedCaption = { extras: [], sentences: [] };

    // Product details normally appear near the top. Searching the first several lines avoids
    // picking up a different brand/model from the seller's footer, hashtags, or catalogue list.
    const heading = lines.slice(0, 8).join(" ");
    const is_multi_item = /\bTWO[-\s]+WATCH(?:ES)?\b/i.test(heading);
    const brand_line = lines.find((line) => /^brand\s*:/i.test(line));
    const explicit_brand = brand_line?.replace(/^brand\s*:\s*/i, "").trim();
    const hashtag_line = lines.filter((line) => line.includes("#")).join(" ");
    out.brand = explicit_brand
        ? canonical_brand(explicit_brand)
        : brand_in_text(heading) ?? brand_in_text(hashtag_line);

    const family = FAMILIES.find(([pattern]) => pattern.test(heading || text));
    out.model = explicit_model(lines);
    // Prefer a recognised family name. Only use a human-readable Model field when no family matched.
    out.family = family?.[1] ?? out.model;
    out.collection = family?.[2];

    // Size: the first millimetre value is the case diameter/size (e.g. 43.5 × 31.4 mm).
    const size = heading.match(/\b(\d{2}(?:\.\d)?)\s*mm\b/i) ?? text.match(/\b(\d{2}(?:\.\d)?)\s*mm\b/i);
    if (size) out.size_mm = Number(size[1]);

    // References must follow an explicit Ref/Reference label, or a reference-like Model field.
    // The word boundary prevents false matches inside words such as "refined" and "refreshing".
    const ref = text.match(/\b(?:ref|reference)\b\.?\s*(?:no\.?)?\s*(?::\s*-?|[-#]\s*)?([A-Z0-9][A-Z0-9./-]{2,})/i);
    const labelled_reference = ref?.[1]?.replace(/[.-]+$/, "").toUpperCase();
    const model_ref = model_reference(lines);
    const valid_reference = (value: string | undefined) =>
        value && /\d/.test(value) && !/NOT[\s-]*FOUND|NOT[\s-]*AVAILABLE|UNKNOWN|UNAVAILABLE|MODEL[\s-]*NOT/i.test(value)
            ? value
            : undefined;
    out.reference = valid_reference(labelled_reference) ?? valid_reference(model_ref);
    if (!out.reference) {
        const searchable_heading = lines.slice(0, 5).filter((line) => !/\b(?:year|size|price|condition)\b/i.test(line)).join(" ");
        const bare = searchable_heading.match(/\b([A-Z]{0,4}\d{5,}[A-Z0-9./-]*|\d{4}\/[A-Z0-9.-]+)\b/i);
        if (bare && !/^20\d{2}$/.test(bare[1])) out.reference = bare[1].toUpperCase();
    }

    // Prefer labelled years. A 1950 in a model name (e.g. Luminor 1950) is not a production year.
    const labelled_year = lines
        .map((line) => line.match(/\b(?:year|dated)\s*[:\-]?\s*(19[5-9]\d|20[0-3]\d)\b/i))
        .find(Boolean);
    if (labelled_year) out.year = Number(labelled_year[1]);
    else {
        const new_or_preowned_year = lines
            .slice(0, 8)
            .filter((line) => /\b(?:brand[\s-]+new|unworn|preowned|pre-owned|new old stock)\b/i.test(line))
            .map((line) => line.match(/\b(20[0-3]\d)\b/))
            .find(Boolean);
        if (new_or_preowned_year) out.year = Number(new_or_preowned_year[1]);
        else {
            const product_year = lines.slice(0, 8)
                .filter((line) => /\b(?:rolex|patek|cartier|omega|tudor|audemars|watch|timepiece)\b/i.test(line))
                .map((line) => line.match(/\b(20[0-3]\d)\b/))
                .find(Boolean);
            if (product_year) out.year = Number(product_year[1]);
        }
    }

    const nickname = heading.match(/[“"]([^”"]{3,24})[”"]/)?.[1]
        ?? NICKNAMES.find((name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\b`, "i").test(heading));
    if (nickname) out.nickname = title_case(nickname);

    // Infer case material only from a line that labels the case/material.
    // This avoids treating a two-tone bracelet or a gold-coloured bezel as a gold case.
    const material_source = lines
        .filter((line) => /\bCASE\b/i.test(line) || /^material\s*[:\-]/i.test(line))
        .join(" ")
        .toUpperCase();
    const carat_gold = material_source.match(/\b(14|18|22)\s*[- ]?CARAT\s*(EVEROSE|ROSE|YELLOW|WHITE|RED)\s*GOLD\b/);
    const two_tone = material_source.match(/STEEL\s*(?:&|AND)?\s*(YELLOW|ROSE|WHITE|EVEROSE)?\s*GOLD/);
    if (carat_gold) out.material = `${carat_gold[1]}k ${title_case(carat_gold[2])} Gold`;
    else if (two_tone) out.material = `Steel & ${two_tone[1] ? title_case(two_tone[1]) + " " : ""}Gold`;
    else if (/\b(\d{2})\s*K[T]?\s*(EVEROSE|ROSE|YELLOW|WHITE|RED)\s*GOLD\b/.test(material_source)) {
        const match = material_source.match(/\b(\d{2})\s*K[T]?\s*(EVEROSE|ROSE|YELLOW|WHITE|RED)\s*GOLD\b/)!;
        out.material = `${match[1]}k ${title_case(match[2])} Gold`;
    } else if (/\b(EVEROSE|ROSE|YELLOW|WHITE|RED) GOLD\b/.test(material_source)) {
        out.material = `${title_case(material_source.match(/\b(EVEROSE|ROSE|YELLOW|WHITE|RED) GOLD\b/)![1])} Gold`;
    } else if (/\bTITANIUM\b/.test(material_source)) out.material = "Titanium";
    else if (/\bCERAMIC CASE\b/.test(material_source)) out.material = "Ceramic";
    else if (/\bOYSTERSTEEL\b/.test(material_source)) out.material = "Oystersteel";
    else if (/\bSTEEL\b/.test(material_source)) out.material = "Stainless Steel";

    // Preserve the dial's actual name/finish while avoiding the preceding brand or case material.
    for (const line of lines) {
        const dial_index = line.search(/\bDIAL\b/i);
        // Only parse concise specification rows here. Narrative such as "The dial is signed..."
        // must not be mistaken for a dial colour.
        if (dial_index < 0 || line.length > 64 || /[.!?]/.test(line)) continue;
        const before_dial = line.slice(0, dial_index).split(/\s[-–—]\s|\s\|\s|\s\/\s/).at(-1)?.trim() ?? "";
        const words = before_dial.split(/\s+/).filter(Boolean);
        const dial_prefix = words.slice(-5).join(" ");
        const colour = [...DIAL_COLOURS].sort((a, b) => b.length - a.length)
            .find((candidate) => new RegExp(`\\b${candidate.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\b`, "i").test(dial_prefix));
        let dial = dial_prefix;
        if (colour) {
            const colour_index = dial_prefix.toLowerCase().lastIndexOf(colour.toLowerCase());
            const after_colour = dial_prefix.slice(colour_index + colour.length).trim().split(/\s+/).filter(Boolean);
            const qualifiers = new Set([
                "diamond", "diamonds", "diamond-set", "index", "indices", "sunburst", "jubilee",
                "grande", "tapisserie", "satin", "brushed", "guilloche", "guilloché", "meteorite",
                "roman", "arabic", "numerals", "markers", "mother", "of", "pearl", "mop",
            ]);
            const accepted = after_colour.filter((word) => qualifiers.has(word.toLowerCase().replace(/[^\p{L}-]/gu, "")));
            // Keep recognised dial descriptors only; don't attach unrelated marketing or Thai text.
            dial = [colour, ...accepted].join(" ");
            if (/^mop$/i.test(colour)) dial = "Mother Of Pearl";
        } else {
            // No recognised colour/finish: leave the dial unspecified rather than saving
            // unrelated words such as "The" or "Asymmetric" as its colour.
            dial = "";
        }
        dial = dial.replace(/^(?:the\s+)?(?:stunning|striking|beautiful|elegant|iconic|classic)\s+/i, "").trim();
        if (dial) out.dial = title_case(dial);
        break;
    }

    // Read bezel wording from its own specification line, not across the whole caption.
    const bezel_line = lines.find((line) => /\bBEZEL\b/i.test(line) && line.length <= 64 && !/[.!?]/.test(line));
    const bezel_match = bezel_line?.match(/^(.{1,52}?)\s+BEZEL\b/i);
    if (bezel_match) out.bezel = title_case(bezel_match[1].trim());

    if (/\bOYSTERFLEX\b/.test(upper)) out.bracelet = "Oysterflex bracelet";
    else if (/\bJUBILEE\b/.test(upper)) out.bracelet = "Jubilee bracelet";
    else if (/\bPRESIDENT(?:IAL)?\b/.test(upper)) out.bracelet = "President bracelet";
    else if (/\bOYSTER BRACELET\b/.test(upper)) out.bracelet = "Oyster bracelet";
    else if (/\bMESH BRACELET\b/.test(upper)) out.bracelet = "Mesh bracelet";
    else if (/\b(?:STAINLESS )?STEEL BRACELET\b|\bOYSTERSTEEL BRACELET\b/.test(upper)) out.bracelet = "Stainless steel bracelet";
    else if (/\bINTEGRATED (?:METAL )?BRACELET\b/.test(upper)) out.bracelet = "Integrated bracelet";
    else if (/\bCOMPOSITE STRAP\b/.test(upper)) out.bracelet = "Composite strap";
    else if (/\bFABRIC|TEXTILE\b/.test(upper)) out.bracelet = "Fabric strap";
    else if (/\bALLIGATOR\b/.test(upper)) out.bracelet = "Alligator leather strap";
    else if (/\bRUBBER\b/.test(upper)) out.bracelet = "Rubber strap";
    else if (/\bLEATHER\b/.test(upper)) out.bracelet = "Leather strap";
    else if (/\bSTRAP\b/.test(upper)) out.bracelet = "Strap";

    if (/\bQUARTZ\b/.test(upper)) out.movement = "Quartz";
    else if (/\bMANUAL\b|HAND[\s-]*WOUND/.test(upper)) out.movement = "Manual";
    else if (/\bAUTOMATIC\b|CO-AXIAL|\bCALIBRE\b|\bCALIBER\b/.test(upper)) out.movement = "Automatic";

    // Box and papers are tri-state: leave them undefined unless the caption explicitly says.
    const full = /\bFULL\s+SET\b/.test(upper);
    const watch_only = /\bONLY WATCH\b|\bWATCH ONLY\b/.test(upper);
    const no_box = /\bNO BOX\b|\bWITHOUT BOX\b/.test(upper);
    const no_papers = /\bNO (?:CARD|PAPERS?)\b|\bWITHOUT (?:CARD|PAPERS?)\b/.test(upper);
    if (full) {
        out.box = true;
        out.papers = true;
    } else {
        if (watch_only || no_box) out.box = false;
        else if (/\bBOX\b/.test(upper)) out.box = true;

        if (watch_only || no_papers) out.papers = false;
        else if (/\bCARD\b|\bPAPERS?\b|\bWARRANTY\b/.test(upper)) out.papers = true;
    }

    const cond = text.match(/\bcondition\s*[:\-\s]*\s*(\d+(?:\.\d+)?)\s*\/\s*10\s*(?:\(\s*([^)]+?)\s*\))?/i);
    if (cond) {
        out.condition_score = Number(cond[1]);
        if (cond[2]) out.condition_note = cond[2].toLowerCase().replace(/supermint/, "super mint");
    }
    if (/\b(UNWORN|BRAND[\s-]*NEW|NEW WATCH)\b/.test(upper)) out.is_new = true;
    else if (/\b(PRE[\s-]*OWNED|USED|SECOND[\s-]*HAND)\b/.test(upper)) out.is_new = false;

    // Only take a number that immediately follows a price label. This prevents Ref.126610LN
    // from becoming a selling price merely because "Price" appears later on the same line.
    for (const line of lines) {
        const labels = [...line.matchAll(/\b(our\s+price|retail(?:\s+price)?|list\s+price|mrp|price)\b/gi)];
        for (const label of labels) {
            const value = amount_after_label(line.slice((label.index ?? 0) + label[0].length));
            if (!value || value < 500) continue;
            const currency = currency_of(line, default_currency);
            if (/\b(?:mrp|retail|list\s+price)\b/i.test(label[0])) out.retail ??= { amount: value, currency };
            else out.price ??= { amount: value, currency };
        }
    }

    if (/\bFULL LINKS\b/.test(upper)) out.extras.push("full links");
    if (/LINK SHORT/.test(upper)) out.extras.push(title_case(upper.match(/\d+\s*LINK SHORT/)?.[0] ?? "a link short").toLowerCase());
    if (/BOTH (?:ORIGINAL )?TAGS/.test(upper)) out.extras.push("both original tags");
    if (/EXTRA STRAP/.test(upper)) out.extras.push("an extra strap");
    if (/ONLINE REGISTERED/.test(upper)) out.extras.push("online registered");
    if (/SEE[\s-]*THROUGH|EXHIBITION CASEBACK/.test(upper)) out.extras.push("see-through caseback");

    const pin = raw.match(/📍\s*([^\n]+)/u)?.[1];
    if (pin) out.city = title_case(clean(pin).trim());

    const wa = raw.match(/wa\.me\/\+?(\d{8,15})/i) ?? raw.match(/whats\s*app[^\n\d+]*(\+?\d[\d\s]{8,16}\d)/i);
    if (wa) out.whatsapp = wa[1].replace(/\D/g, "");

    // Descriptive sentences: preserve real product prose without requiring marketing trigger words.
    // The previous NARRATIVE keyword gate discarded accurate short descriptions from sellers.
    for (const line of lines) {
        const word_count = line.split(/\s+/).length;
        if (word_count < 6 || FIELD_LINE.test(line) || CALL_TO_ACTION.test(line)) continue;
        if (word_count <= 7 && SHORT_SPEC_LINE.test(line)) continue;
        if (/^#[\p{L}\p{N}_]+/u.test(line)) continue;
        out.sentences.push(line);
    }

    // A folder containing two different watches must not collapse their specs into one watch.
    if (is_multi_item) {
        out.family = out.model ?? "Two-Watch Photo Set";
        out.collection = undefined;
        out.nickname = undefined;
        out.reference = undefined;
        out.size_mm = undefined;
        out.year = undefined;
        out.material = undefined;
        out.dial = undefined;
        out.bezel = undefined;
        out.bracelet = undefined;
        out.movement = undefined;
        out.box = undefined;
        out.papers = undefined;
        out.condition_score = undefined;
        out.condition_note = undefined;
        out.is_new = undefined;
        out.price = undefined;
        out.retail = undefined;
    }

    return out;
}
