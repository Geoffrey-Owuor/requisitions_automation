import { ReactNode } from "react";
import Header from "./Header";
import Footer from "./Footer";

type PageShellProps = {
  children: ReactNode;
  /** Constrains the main column. Login uses "narrow"; content pages use "wide". */
  width?: "wide" | "narrow";
  /** Login returns to the current page (path + query) instead of /dashboard. */
  loginReturnsHere?: boolean;
  /** The visitor has a session: the header offers the dashboard, not Login. */
  signedIn?: boolean;
};

/**
 * Ground, wash, header and footer for the public pages.
 *
 * `h-screen` with an inner scroller is required while `html { overflow: hidden }`
 * is set globally in css/globals.css for the dashboard — see note in that file.
 */
const PageShell = ({
  children,
  width = "wide",
  loginReturnsHere = false,
  signedIn = false,
}: PageShellProps) => {
  return (
    <div className="layout-scrollbar bg-canvas selection:bg-brand-100 selection:text-brand-900 h-screen text-slate-900">
      {/* Positioning context spans the scrolled content, not just the
          viewport-tall scroller, so the ambient layer reaches the footer. */}
      <div className="relative flex min-h-full flex-col">
        {/* Ambient Background */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div className="absolute top-[-15%] left-[-10%] h-[55%] w-[55%] rounded-full bg-rose-200/40 blur-[100px] sm:h-[45%] sm:w-[45%] sm:blur-[130px]" />
          <div className="absolute top-[10%] right-[-12%] h-[45%] w-[45%] rounded-full bg-orange-100/45 blur-[100px] sm:h-[35%] sm:w-[35%]" />
          <div className="hero-grid absolute inset-x-0 top-0 h-[60vh]" />
        </div>

        <Header loginReturnsHere={loginReturnsHere} signedIn={signedIn} />

        <main
          className={`relative z-10 mx-auto flex w-full flex-1 flex-col px-4 ${
            width === "narrow" ? "max-w-md" : "max-w-6xl"
          }`}
        >
          {children}
        </main>

        <Footer />
      </div>
    </div>
  );
};

export default PageShell;
