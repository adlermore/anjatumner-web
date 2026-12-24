import { OutagesPage, outagesMetadata } from "@/components/outages/outages-page";

export const generateMetadata = () => outagesMetadata(null);

/** Every outage in Armenia: the map and the list. */
export default function AllOutagesPage() {
  return <OutagesPage scope={null} />;
}
