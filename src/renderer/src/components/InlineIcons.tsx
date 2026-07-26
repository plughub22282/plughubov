import type { ReactNode, SVGProps } from 'react'

type IconProps = Omit<SVGProps<SVGSVGElement>, 'height' | 'width'> & {
  size?: number
}

function Icon({ children, size = 24, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width={size}
      {...props}
    >
      {children}
    </svg>
  )
}

export function Play(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m6 3 14 9-14 9z" />
    </Icon>
  )
}

export function Pause(props: IconProps) {
  return (
    <Icon {...props}>
      <rect height="16" rx="1" width="4" x="6" y="4" />
      <rect height="16" rx="1" width="4" x="14" y="4" />
    </Icon>
  )
}

export function Volume1(props: IconProps) {
  return (
    <Icon {...props}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    </Icon>
  )
}

export function Volume2(props: IconProps) {
  return (
    <Icon {...props}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </Icon>
  )
}

export function VolumeX(props: IconProps) {
  return (
    <Icon {...props}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="m16 9 6 6" />
      <path d="m22 9-6 6" />
    </Icon>
  )
}

export function X(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Icon>
  )
}

export function Download(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </Icon>
  )
}

export function Gift(props: IconProps) {
  return (
    <Icon {...props}>
      <rect height="4" rx="1" width="18" x="3" y="8" />
      <path d="M5 12v9h14v-9" />
      <path d="M12 8v13" />
      <path d="M12 8H7.5a2.5 2.5 0 1 1 2.45-3c.34 1.43 2.05 3 2.05 3Z" />
      <path d="M12 8h4.5a2.5 2.5 0 1 0-2.45-3C13.71 6.43 12 8 12 8Z" />
    </Icon>
  )
}

export function Music(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </Icon>
  )
}
