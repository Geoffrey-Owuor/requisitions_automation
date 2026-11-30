import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const Footer = () => {
  // z-0, not above the content: a page's content (z-10) must paint over it,
  // dropdowns included, while it still covers backgrounds at z-0 before it
  return (
    <footer className="relative z-0">
      <div className="mx-auto max-w-6xl px-4 pb-5 sm:px-6">
        <div className="h-px w-full bg-linear-to-r from-transparent via-rose-200/60 to-transparent" />
        <div className="flex flex-col items-center justify-between gap-3 pt-5 sm:flex-row">
          <p className="text-[13px] text-slate-500">
            © {new Date().getFullYear()} Hotpoint Appliances Ltd
          </p>

          <div className="flex items-center gap-2">
            <span className="rounded-compact inline-flex items-center gap-1.5 border border-rose-100 bg-rose-50/60 px-3 py-1 text-[11px] font-semibold tracking-wide text-rose-600 uppercase">
              <ShieldCheck size={12} />
              Internal Use Only
            </span>
            <Link
              href="/guidelines/travel"
              className="rounded-compact px-3 py-1 text-[12px] font-medium text-slate-500 transition-colors hover:bg-white hover:text-rose-600"
            >
              Guidelines
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
