import get_featured from "@/app/server/get_featured";
import Featured_Card from "./featured_card";
import NewView from "./new_view";

export default async function Featured() {
    const watches = await get_featured();

    return (
        <NewView heading={"Featured"}>
            {watches.map((data) => (
                <Featured_Card key={data.slug} data={data} />
            ))}
        </NewView>
    );
}
