import type { ReactElement } from 'react'

export type IconName =
  | 'building' | 'gauge' | 'layers' | 'boxes' | 'package' | 'alert' | 'clock' | 'activity'
  | 'play' | 'pause' | 'reset' | 'download' | 'bulb' | 'sliders' | 'plus' | 'close'
  | 'up' | 'down' | 'copy' | 'chart' | 'check' | 'arrow-right' | 'truck' | 'workers'
  | 'press' | 'droplet' | 'wrench' | 'search' | 'user' | 'printer'
  | 'lathe' | 'mill' | 'grind' | 'gear'

const PATHS: Record<IconName, ReactElement> = {
  building: (
    <>
      <path d="M4 20V9.5L12 5l8 4.5V20" />
      <path d="M9 20v-4.5h6V20" />
      <path d="M3 20h18" />
      <path d="M7.5 11.5h2M14.5 11.5h2" />
    </>
  ),
  gauge: (
    <>
      <path d="M4.2 16.5a8.2 8.2 0 1 1 15.6 0" />
      <path d="M12 16.5l3.6-4" />
      <circle cx="12" cy="16.5" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3.5 8.2 4-8.2 4-8.2-4 8.2-4Z" />
      <path d="m3.8 12 8.2 4 8.2-4" />
      <path d="m3.8 16.6 8.2 4 8.2-4" />
    </>
  ),
  boxes: (
    <>
      <path d="M3.5 8.6 12 4.2l8.5 4.4v7L12 20l-8.5-4.4v-7Z" />
      <path d="M3.5 8.6 12 13l8.5-4.4" />
      <path d="M12 13v7" />
    </>
  ),
  package: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="m8.4 12.2 2.4 2.4 4.8-5" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.4 3.6 19.2h16.8L12 4.4Z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.4V12l3.2 2" />
    </>
  ),
  activity: (
    <>
      <path d="M3 12.4h3.4l2.4-6 3.8 12 2.4-6H21" />
    </>
  ),
  play: (
    <>
      <path d="M8 5.6v12.8L18.4 12 8 5.6Z" fill="currentColor" stroke="none" />
    </>
  ),
  pause: (
    <>
      <rect x="7.4" y="5.6" width="3.2" height="12.8" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.4" y="5.6" width="3.2" height="12.8" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  reset: (
    <>
      <path d="M4.2 10.2A8 8 0 1 1 5 16.6" />
      <path d="M4 4.8v5.4h5.4" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v10.4" />
      <path d="m7.8 10.4 4.2 4.2 4.2-4.2" />
      <path d="M4.6 19.4h14.8" />
    </>
  ),
  bulb: (
    <>
      <path d="M9.4 18.2h5.2" />
      <path d="M10.2 21h3.6" />
      <path d="M8.3 14.6a6 6 0 1 1 7.4 0c-.8.8-1.2 1.6-1.2 2.4H9.5c0-.8-.4-1.6-1.2-2.4Z" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7.5h8.4M17.6 7.5h2.4" />
      <path d="M4 16.5h3.4M12.6 16.5h7.4" />
      <circle cx="15" cy="7.5" r="2.2" />
      <circle cx="10" cy="16.5" r="2.2" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  close: (
    <>
      <path d="M6 6l12 12M18 6 6 18" />
    </>
  ),
  up: (
    <>
      <path d="M12 19V5M6 11l6-6 6 6" />
    </>
  ),
  down: (
    <>
      <path d="M12 5v14M6 13l6 6 6-6" />
    </>
  ),
  copy: (
    <>
      <rect x="8.4" y="8.4" width="11.2" height="11.2" rx="2.4" />
      <path d="M15.6 8.4V6.8A2.4 2.4 0 0 0 13.2 4.4H6.8A2.4 2.4 0 0 0 4.4 6.8v6.4a2.4 2.4 0 0 0 2.4 2.4h1.6" />
    </>
  ),
  chart: (
    <>
      <path d="M4.5 4.5v15h15" />
      <path d="M8.5 16v-4.4M12.5 16V7.6M16.5 16v-6.2" />
    </>
  ),
  check: (
    <>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </>
  ),
  'arrow-right': (
    <>
      <path d="M4.5 12h14" /><path d="m13 6.5 5.5 5.5L13 17.5" />
    </>
  ),
  truck: (
    <>
      <path d="M3 6.5h10.5v10H3z" />
      <path d="M13.5 10h4l3 3v3.5h-7" />
      <circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  workers: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.8 19.2c0-3 2.3-5.2 5.2-5.2s5.2 2.2 5.2 5.2" />
      <path d="M16.2 5.4a3 3 0 0 1 0 5.6" />
      <path d="M17.4 14.4c1.9.6 3.2 2.4 3.2 4.8" />
    </>
  ),
  press: (
    <>
      <path d="M4.5 4.5h15" />
      <path d="M12 8.5v6" />
      <path d="m8.5 11.5 3.5 3.5 3.5-3.5" />
      <path d="M6 19.5h12" />
      <path d="M8 4.5v2h8v-2" />
    </>
  ),
  droplet: (
    <>
      <path d="M12 3.4c3.1 3.9 4.9 6.5 4.9 8.9a4.9 4.9 0 0 1-9.8 0c0-2.4 1.8-5 4.9-8.9Z" />
      <path d="M9.6 13.4a2.4 2.4 0 0 0 2.4 2.4" />
    </>
  ),
  wrench: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1" />
      <path d="m5.5 5.5 1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.2" />
      <path d="m15.4 15.4 4.4 4.4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5.4 20a6.6 6.6 0 0 1 13.2 0" />
    </>
  ),
  printer: (
    <>
      <path d="M7 9V4.8h10V9" />
      <rect x="4" y="9" width="16" height="7.4" rx="2" />
      <path d="M7.4 14.2h9.2V20H7.4z" />
      <path d="M16.8 11.4h.01" />
    </>
  ),
  lathe: (
    <>
      <path d="M3 15h18" />
      <path d="M6 15V8h4.5v7" />
      <circle cx="8.2" cy="11" r="1.7" />
      <path d="M14 15v-4h3.5v4" />
      <path d="M17.5 11.5h2.5" />
    </>
  ),
  mill: (
    <>
      <path d="M4 20V7" />
      <path d="M4 7h7" />
      <path d="M8 4v6" />
      <path d="M3 20h17" />
      <path d="M13 20v-5h5v5" />
      <path d="M15 15V9" />
    </>
  ),
  grind: (
    <>
      <circle cx="12" cy="11" r="4.4" />
      <path d="M12 6.6v8.8M7.6 11h8.8" />
      <path d="M4 19h16" />
      <path d="M6 19v-2M18 19v-2" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 3.4v3M12 17.6v3M3.4 12h3M17.6 12h3M5.9 5.9l2.1 2.1M16 16l2.1 2.1M18.1 5.9 16 8M8 16l-2.1 2.1" />
    </>
  ),
}

export function Icon({ name, size = 18, stroke = 1.7 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
