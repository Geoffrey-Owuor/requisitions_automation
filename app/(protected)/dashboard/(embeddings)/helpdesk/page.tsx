import { Metadata } from "next";
import EmbeddedAppFrame from "@/components/Iframes/EmbeddedAppFrame";
import { HelpDeskIcon } from "@/components/Iframes/AppIcons";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Hotpoint HelpDesk",
  description: "Hotpoint internal helpdesk system",
};

const page = async () => {
  // Retrieve the decoded jose JWT session data
  const session = await getSession();

  // If no session exists, block access and redirect to the public login page
  if (!session) {
    redirect("/login?returnTo=%2Fdashboard%2Fhelpdesk");
  }

  // The SSO URL is signed by /api/embed/helpdesk when the iframe loads it,
  // never baked into this page - back/forward navigation reuses the rendered
  // page and would replay an expired timestamp.
  return (
    <EmbeddedAppFrame
      src="/api/embed/helpdesk"
      title="Hotpoint HelpDesk"
      icon={<HelpDeskIcon />}
    />
  );
};

export default page;
