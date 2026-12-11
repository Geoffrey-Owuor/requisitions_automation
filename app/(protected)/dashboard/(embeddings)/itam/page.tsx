import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import EmbeddedAppFrame from "@/components/Iframes/EmbeddedAppFrame";
import { ItamIcon } from "@/components/Iframes/AppIcons";
import { getSession } from "@/lib/session";
import { getUserRoles } from "@/serverActions/GetUserRoles";
import { canUseItam } from "@/lib/itam";
import { NOT_FOUND_METADATA } from "@/lib/notFoundMetadata";
import { cache } from "react";

// Only holders of the itam role (migration 048). Anyone else gets the
// dashboard's not-found screen, tab title included, as for a page they can't
// see in the nav. /api/embed/itam checks again before signing anything.
const hasItamRole = cache(async () => {
  const session = await getSession();
  return session ? canUseItam(await getUserRoles(session.email)) : false;
});

export async function generateMetadata(): Promise<Metadata> {
  if (!(await hasItamRole())) return NOT_FOUND_METADATA;
  return {
    title: "IT Asset Management",
    description: "IT Asset Management embedded web app",
  };
}

const page = async () => {
  const session = await getSession();
  if (!session) {
    redirect("/login?returnTo=%2Fdashboard%2Fitam");
  }
  if (!(await hasItamRole())) notFound();

  // The SSO URL is signed by /api/embed/itam when the iframe loads it, never
  // baked into this page - back/forward navigation reuses the rendered page
  // and would replay an expired timestamp.
  return (
    <EmbeddedAppFrame
      src="/api/embed/itam"
      title="IT Asset Management"
      icon={<ItamIcon />}
    />
  );
};

export default page;
