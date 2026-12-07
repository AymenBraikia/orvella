import { unstable_cache } from "next/cache";

import { items_collection } from "../db/collections";
import { active_ref } from "./ref";
import { Item } from "@/app/(site)/lib/filters";
import { to_public_item } from "@/app/(site)/lib/stock";
import { current_demo } from "./storefront";
import get_items from "./get_items";

const limit = 8;

const get_cached_new = unstable_cache(
    async (ref: string | undefined): Promise<Item[]> => {
        const collection = await items_collection();

        const refED = collection
            .find(
                { preview: ref, deleted: { $ne: true } },
                {
                    sort: { _id: -1 },
                    limit,
                    projection: { _id: 0 },
                },
            )
            .toArray();

        return (await refED).length
            ? refED
            : collection
                  .find(
                      { preview: { $exists: false }, deleted: { $ne: true } },
                      {
                          sort: { _id: -1 },
                          limit,
                          projection: { _id: 0 },
                      },
                  )
                  .toArray();
    },
    ["watches:new"],
    {
        revalidate: 3600,
        tags: ["watches"],
    },
);

async function get_new(): Promise<Item[]> {
    // A lead demo (/<locale>/<demo>): all its own products, newest first.
    if (current_demo()) return (await get_items()).sort((a, b) => new Date(b.date_added).getTime() - new Date(a.date_added).getTime()).filter((e, i) => i < limit);

    const ref = await active_ref();

    const now = Date.now();
    const data = (await get_cached_new(ref)).map((item) => to_public_item(item, now));

    // No ref -> normal new arrivals
    if (!ref) return JSON.parse(JSON.stringify(data));

    // Ref -> show matching preview watches
    const previewed = data.filter((watch) => watch.preview === ref);

    // No matching preview -> fall back to normal new arrivals
    return JSON.parse(JSON.stringify(previewed.length > 0 ? previewed : data));
}

export default get_new;
