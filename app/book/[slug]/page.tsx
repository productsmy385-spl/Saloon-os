import PublicBooking from "./public-booking";
export default async function BookPage({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return <PublicBooking slug={slug}/>}
