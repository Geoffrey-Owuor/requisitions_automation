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
