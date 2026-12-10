import { Metadata } from "next";
import EmbeddedAppFrame from "@/components/Iframes/EmbeddedAppFrame";
import { StaffPurchaseIcon } from "@/components/Iframes/AppIcons";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Staff Product Purchase",
  description: "Staff Product Purchase Embedded web app",
};

const page = async () => {
  // Retrieve the decoded jose JWT session data
  const session = await getSession();

  // If no session exists, block access and redirect to the public login page
  if (!session) {
    redirect("/login?returnTo=%2Fdashboard%2Fstaffproductpurchase");
  }

  // The SSO URL is signed by /api/embed/staffproductpurchase when the iframe
  // loads it, never baked into this page - back/forward navigation reuses the
  // rendered page and would replay an expired timestamp.
  return (
    <EmbeddedAppFrame
      src="/api/embed/staffproductpurchase"
      title="Staff Product Purchase"
      icon={<StaffPurchaseIcon />}
    />
  );
};

export default page;
