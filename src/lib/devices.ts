const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
];

function firstMatch(userAgent: string, patterns: [RegExp, string][]) {
  return patterns.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;
}

type DeviceText = { unknown: string; browserOn: (browser: string, system: string) => string };

const ENGLISH_DEVICE_TEXT: DeviceText = {
  unknown: 'Unknown device',
  browserOn: (browser, system) => `${browser} on ${system}`,
};

export function describeDevice(userAgent: string | null, text: DeviceText = ENGLISH_DEVICE_TEXT) {
  if (!userAgent) {
    return text.unknown;
  }
  const browser = firstMatch(userAgent, BROWSERS);
  const system = firstMatch(userAgent, SYSTEMS);
  if (browser && system) {
    return text.browserOn(browser, system);
  }
  return browser ?? system ?? text.unknown;
}

const MOBILE_PATTERN = /Android|iPhone|iPad|iPod|Mobile/;

export function isMobileDevice(userAgent: string | null) {
  return userAgent ? MOBILE_PATTERN.test(userAgent) : false;
}
