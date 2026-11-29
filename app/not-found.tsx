import PageShell from "@/components/PageShell";
import NotFoundCard from "@/components/NotFoundCard";
import { getSession } from "@/lib/session";

// Unmatched URLs anywhere, and notFound() outside the dashboard (which has
// its own, inside the signed-in shell). A signed-in visitor gets the
// dashboard instead of Login, in the header and on the card.
export default async function NotFound() {
  const signedIn = (await getSession()) !== null;

  return (
    <PageShell width="narrow" signedIn={signedIn}>
      <NotFoundCard
        homeHref={signedIn ? "/dashboard" : "/"}
        homeLabel={signedIn ? "Go to dashboard" : "Return to homepage"}
      />
    </PageShell>
  );
}
