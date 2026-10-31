type AvatarProps = {
  name: string;
  src: string | null;
  size?: number;
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function Avatar({ name, src, size = 64 }: AvatarProps) {
  const style = { width: size, height: size };

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} style={style} className="rounded-full border object-cover" />
    );
  }

  return (
    <span
      style={style}
      className="inline-flex items-center justify-center rounded-full border bg-gray-100 font-semibold text-gray-600"
    >
      {initials(name) || '?'}
    </span>
  );
}
