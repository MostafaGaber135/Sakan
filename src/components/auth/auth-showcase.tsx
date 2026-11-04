import { Bell, Receipt, Wrench, type LucideIcon } from 'lucide-react';

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Receipt,
    title: 'Fees and expenses, in the open',
    body: 'Every unit sees what it owes and where the money went.',
  },
  {
    icon: Wrench,
    title: 'Maintenance that gets done',
    body: 'Report a problem, assign it, and follow it to the end.',
  },
  {
    icon: Bell,
    title: 'One place for the building',
    body: 'Announcements, polls and reminders reach every resident.',
  },
];

const WINDOW_ROWS = [0, 1, 2, 3, 4];
const WINDOW_COLUMNS = [0, 1, 2];

function BuildingIllustration() {
  return (
    <svg viewBox="0 0 360 260" aria-hidden className="w-full max-w-90" fill="none">
      <rect x="20" y="236" width="320" height="2" rx="1" fill="currentColor" opacity="0.25" />
      <rect x="70" y="40" width="130" height="196" rx="6" fill="currentColor" opacity="0.16" />
      <rect
        x="70"
        y="40"
        width="130"
        height="196"
        rx="6"
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeWidth="2"
      />
      {WINDOW_ROWS.map((row) =>
        WINDOW_COLUMNS.map((column) => (
          <rect
            key={`${row}-${column}`}
            x={88 + column * 34}
            y={60 + row * 30}
            width="22"
            height="16"
            rx="2"
            fill="currentColor"
            opacity={(row + column) % 3 === 0 ? 0.85 : 0.35}
          />
        )),
      )}
      <path d="M122 236v-26a13 13 0 0 1 26 0v26" fill="currentColor" opacity="0.55" />
      <rect x="214" y="110" width="80" height="126" rx="6" fill="currentColor" opacity="0.1" />
      <rect
        x="214"
        y="110"
        width="80"
        height="126"
        rx="6"
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="2"
      />
      {[0, 1, 2].map((row) =>
        [0, 1].map((column) => (
          <rect
            key={`side-${row}-${column}`}
            x={228 + column * 30}
            y={128 + row * 30}
            width="20"
            height="14"
            rx="2"
            fill="currentColor"
            opacity="0.3"
          />
        )),
      )}
      <g transform="translate(222 46)">
        <rect width="112" height="52" rx="10" fill="currentColor" opacity="0.95" />
        <rect x="14" y="14" width="44" height="6" rx="3" className="fill-accent" opacity="0.5" />
        <rect x="14" y="28" width="70" height="10" rx="3" className="fill-accent" />
        <circle cx="94" cy="20" r="8" className="fill-accent" opacity="0.8" />
      </g>
      <g transform="translate(24 150)">
        <rect width="64" height="40" rx="10" fill="currentColor" opacity="0.95" />
        <path
          d="m22 21 7 7 14-14"
          className="stroke-accent"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export function AuthShowcase() {
  return (
    <aside className="relative hidden overflow-hidden bg-accent text-on-accent lg:flex lg:flex-col lg:justify-between lg:gap-10 lg:p-12">
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-on-accent opacity-[0.06]" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-on-accent opacity-[0.05]" />
      <div className="relative flex flex-col gap-3">
        <p className="text-sm font-medium opacity-80">Sakan · Building management</p>
        <h2 className="max-w-md text-[28px] leading-9 font-semibold tracking-[-0.01em]">
          Run your building like everyone can see the books.
        </h2>
      </div>
      <div className="relative flex justify-center">
        <BuildingIllustration />
      </div>
      <ul className="relative flex flex-col gap-4">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-on-accent/12">
              <Icon size={18} strokeWidth={1.75} aria-hidden />
            </span>
            <span className="flex flex-col">
              <span className="font-medium">{title}</span>
              <span className="text-sm opacity-80">{body}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
