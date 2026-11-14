const SPARK_PATH =
  'M12 0c.9 6.3 5.7 11.1 12 12-6.3.9-11.1 5.7-12 12-.9-6.3-5.7-11.1-12-12C6.3 11.1 11.1 6.3 12 0z';

/** Sakai's mark: Sakan's arch turned into a speech bubble, with a spark inside. */
export function SakaiLogo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden
      className={className}
      focusable="false"
    >
      <circle cx="32" cy="32" r="32" fill="#0e6b6f" />
      <path
        d="M19 44V29a13 13 0 0 1 26 0v15H29l-6 6v-6z"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <svg x="25.5" y="25" width="13" height="13" viewBox="0 0 24 24">
        <path d={SPARK_PATH} fill="#fff" />
      </svg>
    </svg>
  );
}
