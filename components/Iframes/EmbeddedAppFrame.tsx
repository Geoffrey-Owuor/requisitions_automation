"use client";
import { Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";

// The iframe of an embedded internal app (HelpDesk, Staff Purchase, IT
// Assets), behind a loader showing the app's icon until its first page
// loads. `src` is the app's /api/embed/<app> route, which signs the SSO
// hand-off when the iframe requests it.
const EmbeddedAppFrame = ({
  src,
  title,
  icon,
}: {
  src: string;
  title: string;
  // Inlined, so the loader shows it on first paint without a request
  icon: ReactNode;
}) => {
  const [isLoading, setIsLoading] = useState(true);
  return (
    <div className="relative h-full w-full bg-white dark:bg-neutral-950">
      {isLoading && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
          <div className="mb-12 h-30 w-30">{icon}</div>
          <Loader2 className="h-12 w-12 animate-spin text-neutral-500 dark:text-neutral-400" />

          <div className="absolute right-0 bottom-6 left-0 px-4 text-center">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              © {new Date().getFullYear()} Hotpoint Appliances Ltd. Internal Use
              Only
            </p>
          </div>
        </div>
      )}

      <iframe
        src={src}
        title={title}
        className={`h-full w-full border-none transition-opacity duration-500 ${
          isLoading ? "opacity-0" : "opacity-100"
        }`}
        allow="clipboard-read; clipboard-write"
        onLoad={() => setIsLoading(false)}
      />
    </div>
  );
};

export default EmbeddedAppFrame;
