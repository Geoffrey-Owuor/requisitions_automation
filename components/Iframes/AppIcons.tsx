import HotpointMark from "@/components/HotpointMark";

// The embedded apps' icons for EmbeddedAppFrame's loader, inlined so they
// show on first paint without a request.

// issue-desk-embedded/app/icon0.svg
export const HelpDeskIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    className="h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="helpdesk-icon-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#38a3f5" />
        <stop offset="1" stopColor="#0b4fc6" />
      </linearGradient>
    </defs>
    <rect
      width="512"
      height="512"
      rx="112"
      fill="url(#helpdesk-icon-gradient)"
    />
    <path
      fill="#ffffff"
      d="M176 120h160a72 72 0 0 1 72 72v104a72 72 0 0 1-72 72H246l-78 58a10 10 0 0 1-16-8v-50a72 72 0 0 1-48-68V192a72 72 0 0 1 72-72z"
    />
    <path
      fill="none"
      stroke="#0b4fc6"
      strokeWidth="40"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M190 247l46 46 88-92"
    />
  </svg>
);

// Staff Purchase uses the Hotpoint mark
export const StaffPurchaseIcon = () => <HotpointMark className="h-full w-full" />;

// it-asset-management/app/icon.svg
export const ItamIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 32 32"
    className="h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="itam-icon-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#6366f1" />
        <stop offset="1" stopColor="#4338ca" />
      </linearGradient>
    </defs>
    <rect width="32" height="32" rx="8" fill="url(#itam-icon-gradient)" />
    <rect
      x="0.5"
      y="0.5"
      width="31"
      height="31"
      rx="7.5"
      fill="none"
      stroke="#a5b4fc"
      strokeOpacity="0.45"
    />
    <path d="M16 6.5 24.5 11 16 15.5 7.5 11Z" fill="#ffffff" />
    <path d="M7.5 11 16 15.5V25.5L7.5 21Z" fill="#e0e7ff" />
    <path d="M16 15.5 24.5 11V21L16 25.5Z" fill="#a5b4fc" />
  </svg>
);
