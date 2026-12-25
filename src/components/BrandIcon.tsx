import { memo } from 'react'
import type { BrandKey } from '../types'

interface BrandIconProps {
  brand: BrandKey
  name?: string
  customColor?: string
  customEmoji?: string
  size?: number
  className?: string
}

/**
 * Tactile iOS-style squircle brand icons designed to match Rema's calendar tiles.
 */
export const BrandIcon = memo(function BrandIcon({
  brand,
  name = '',
  customColor = '#18181B',
  customEmoji,
  size = 34,
  className = '',
}: BrandIconProps) {
  const radius = Math.round(size * 0.28)

  const wrapperStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: radius,
  }

  switch (brand) {
    case 'spotify':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#121212] shadow-[0_2px_6px_rgba(0,0,0,0.18)] ring-1 ring-black/10 ${className}`}
        >
          <svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10.5" fill="#1ED760" />
            <path
              d="M7.1 9.8C10.4 8.8 14.5 9.1 17.3 10.7"
              stroke="#121212"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M7.9 12.8C10.6 12 14 12.2 16.3 13.6"
              stroke="#121212"
              strokeWidth="1.65"
              strokeLinecap="round"
            />
            <path
              d="M8.7 15.6C10.9 15 13.5 15.2 15.4 16.3"
              stroke="#121212"
              strokeWidth="1.45"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )

    case 'notion':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-white shadow-[0_2px_6px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.08] ${className}`}
        >
          <svg width={size * 0.68} height={size * 0.68} viewBox="0 0 24 24" fill="none">
            <path
              d="M5.2 4.6L16.3 3.7C17.1 3.6 17.6 3.8 18.2 4.3L20.1 5.7C20.5 6 20.6 6.2 20.6 6.7V18.8C20.6 19.6 20.2 20 19.2 20.1L7.6 20.8C6.9 20.8 6.5 20.7 6.1 20.2L4.2 17.7C3.8 17.2 3.7 16.8 3.7 16.2V6.1C3.7 5.2 4.1 4.7 5.2 4.6Z"
              fill="#FFFFFF"
              stroke="#191919"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path
              d="M7.7 7.6L18.5 6.9V18.5L7.7 19.1V7.6Z"
              fill="#FFFFFF"
              stroke="#191919"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M10.2 16.4V10.1H11.5L14.8 14.9V10.1H16.1V16.4H14.8L11.5 11.7V16.4H10.2Z"
              fill="#191919"
            />
          </svg>
        </div>
      )

    case 'google-one':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-white shadow-[0_2px_6px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.08] ${className}`}
        >
          <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" fill="none">
            {/* Classic 4-color Google One numeral "1" */}
            <path
              d="M8.5 9.1L12.7 5.7C13.6 5 15 5.6 15 6.8V10.5H11.6V9.9L10.3 11C9.5 11.6 8.3 11.4 7.8 10.6C7.4 10 7.7 9.6 8.5 9.1Z"
              fill="#EA4335"
            />
            <rect x="11.6" y="10.2" width="3.4" height="5.2" fill="#FBBC04" />
            <path
              d="M11.6 15.1H15V17.4C15 18.4 14.2 19.2 13.3 19.2C12.3 19.2 11.6 18.4 11.6 17.4V15.1Z"
              fill="#34A853"
            />
            <path
              d="M11.6 6.8C11.6 5.8 12.3 5 13.3 5C14.2 5 15 5.8 15 6.8V10.4H11.6V6.8Z"
              fill="#4285F4"
            />
          </svg>
        </div>
      )

    case 'dropbox':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#0061FF] shadow-[0_2px_6px_rgba(0,97,255,0.28)] ${className}`}
        >
          <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" fill="#FFFFFF">
            <path d="M7.2 4.5L2 7.8L7.2 11.1L12 7.8L7.2 4.5Z" />
            <path d="M16.8 4.5L12 7.8L16.8 11.1L22 7.8L16.8 4.5Z" />
            <path d="M2 14.4L7.2 17.7L12 14.4L7.2 11.1L2 14.4Z" />
            <path d="M16.8 11.1L12 14.4L16.8 17.7L22 14.4L16.8 11.1Z" />
            <path d="M12 15.6L7.2 18.8L12 21.6L16.8 18.8L12 15.6Z" />
          </svg>
        </div>
      )

    case 'netflix':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#141414] shadow-[0_2px_6px_rgba(0,0,0,0.22)] ring-1 ring-black/15 ${className}`}
        >
          <svg width={size * 0.58} height={size * 0.64} viewBox="0 0 24 24" fill="none">
            <path d="M6.5 3.5H10.2V20.5H6.5V3.5Z" fill="#B1060F" />
            <path d="M13.8 3.5H17.5V20.5H13.8V3.5Z" fill="#B1060F" />
            <path d="M6.5 3.5H10.2L17.5 20.5H13.8L6.5 3.5Z" fill="#E50914" />
          </svg>
        </div>
      )

    case 'chatgpt':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#18181B] shadow-[0_2px_6px_rgba(0,0,0,0.22)] ring-1 ring-black/15 ${className}`}
        >
          <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 24 24" fill="none">
            <g stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="2.7" />
              <path d="M12 4.3C14.1 4.3 15.8 5.9 15.8 7.9V10.1" />
              <path d="M18.7 8.2C19.7 10 19.1 12.3 17.3 13.3L15.4 14.4" />
              <path d="M18.7 15.8C17.6 17.6 15.3 18.2 13.5 17.2L11.6 16.1" />
              <path d="M12 19.7C9.9 19.7 8.2 18.1 8.2 16.1V13.9" />
              <path d="M5.3 15.8C4.3 14 4.9 11.7 6.7 10.7L8.6 9.6" />
              <path d="M5.3 8.2C6.4 6.4 8.7 5.8 10.5 6.8L12.4 7.9" />
            </g>
          </svg>
        </div>
      )

    case 'claude':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#D97757] shadow-[0_2px_6px_rgba(217,119,87,0.3)] ${className}`}
        >
          <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" fill="none">
            <g stroke="#FFF8F4" strokeWidth="1.85" strokeLinecap="round">
              <line x1="12" y1="4.5" x2="12" y2="19.5" />
              <line x1="4.5" y1="12" x2="19.5" y2="12" />
              <line x1="6.7" y1="6.7" x2="17.3" y2="17.3" />
              <line x1="17.3" y1="6.7" x2="6.7" y2="17.3" />
            </g>
            <circle cx="12" cy="12" r="2.2" fill="#FFF8F4" />
          </svg>
        </div>
      )

    case 'icloud':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-b from-[#FFFFFF] to-[#EEF6FF] shadow-[0_2px_6px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.07] ${className}`}
        >
          <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none">
            <path
              d="M7.2 17.5H16.9C19.2 17.5 21 15.8 21 13.7C21 11.7 19.4 10.1 17.4 9.9C16.8 7.1 14.3 5 11.3 5C7.9 5 5.2 7.6 5.1 10.9C3.8 11.4 3 12.6 3 14.1C3 16 4.9 17.5 7.2 17.5Z"
              fill="#38A1FF"
            />
          </svg>
        </div>
      )

    case 'youtube':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-white shadow-[0_2px_6px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.08] ${className}`}
        >
          <svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="#FF0033" />
            <path d="M10.2 9.1L15.3 12L10.2 14.9V9.1Z" fill="#FFFFFF" />
          </svg>
        </div>
      )

    case 'amazon':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#00A8E1] shadow-[0_2px_6px_rgba(0,168,225,0.28)] ${className}`}
        >
          <svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24" fill="none">
            <text
              x="12"
              y="12.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="8.5"
              fontWeight="800"
              fontFamily="system-ui, sans-serif"
            >
              prime
            </text>
            <path
              d="M5.5 15.5C9.2 18.2 14.8 18.2 18.5 15.5"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M16.6 15.1L18.9 15.3L18.2 17.5"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )

    case 'disney':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#0A1A4F] to-[#1A4B9F] shadow-[0_2px_6px_rgba(10,26,79,0.3)] ${className}`}
        >
          <svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24" fill="none">
            <path
              d="M4.5 11.5C7.2 6.8 15.2 6.2 19 10.6"
              stroke="#67E8F9"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <text
              x="12"
              y="17"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
            >
              D+
            </text>
          </svg>
        </div>
      )

    case 'figma':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#1E1E1E] shadow-[0_2px_6px_rgba(0,0,0,0.2)] ${className}`}
        >
          <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
            <path d="M8.5 3.5H12V9H8.5C7 9 5.8 7.8 5.8 6.25C5.8 4.7 7 3.5 8.5 3.5Z" fill="#F24E1E" />
            <path d="M12 3.5H15.5C17 3.5 18.2 4.7 18.2 6.25C18.2 7.8 17 9 15.5 9H12V3.5Z" fill="#FF7262" />
            <path d="M8.5 9H12V14.5H8.5C7 14.5 5.8 13.3 5.8 11.75C5.8 10.2 7 9 8.5 9Z" fill="#A259FF" />
            <circle cx="15.1" cy="11.75" r="2.75" fill="#1ABCFE" />
            <path d="M8.5 14.5H12V17.25C12 18.8 10.8 20 9.25 20C7.7 20 5.8 18.8 5.8 17.25C5.8 15.7 7 14.5 8.5 14.5Z" fill="#0ACF83" />
          </svg>
        </div>
      )

    case 'adobe':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#FA0F00] shadow-[0_2px_6px_rgba(250,15,0,0.26)] ${className}`}
        >
          <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 24 24" fill="#FFFFFF">
            <path d="M14.3 4.5H19.8V19.5L14.3 4.5Z" />
            <path d="M9.7 4.5H4.2V19.5L9.7 4.5Z" />
            <path d="M12 10.2L15.4 19.5H12.9L11.9 16.6H9.6L12 10.2Z" />
          </svg>
        </div>
      )

    case 'github':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#18181B] shadow-[0_2px_6px_rgba(0,0,0,0.2)] ${className}`}
        >
          <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 24 24" fill="#FFFFFF">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M12 2.5C6.75 2.5 2.5 6.75 2.5 12C2.5 16.2 5.22 19.75 9 21C9.48 21.09 9.65 20.8 9.65 20.54C9.65 20.31 9.64 19.55 9.64 18.74C7 19.31 6.44 17.62 6.44 17.62C6.01 16.52 5.38 16.23 5.38 16.23C4.52 15.64 5.45 15.65 5.45 15.65C6.4 15.72 6.9 16.63 6.9 16.63C7.75 18.08 9.13 17.66 9.68 17.42C9.76 16.8 10.01 16.38 10.28 16.14C8.17 15.9 5.95 15.08 5.95 11.44C5.95 10.4 6.32 9.55 6.93 8.88C6.83 8.64 6.5 7.67 7.02 6.35C7.02 6.35 7.82 6.09 9.64 7.33C10.4 7.12 11.21 7.01 12.01 7.01C12.81 7.01 13.62 7.12 14.38 7.33C16.2 6.09 17 6.35 17 6.35C17.52 7.67 17.19 8.64 17.09 8.88C17.7 9.55 18.07 10.4 18.07 11.44C18.07 15.09 15.85 15.89 13.73 16.13C14.07 16.43 14.38 17.01 14.38 17.91C14.38 19.2 14.37 20.23 14.37 20.54C14.37 20.8 14.54 21.1 15.03 21C18.8 19.75 21.5 16.2 21.5 12C21.5 6.75 17.25 2.5 12 2.5Z"
            />
          </svg>
        </div>
      )

    case 'apple-music':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#FF5E7E] to-[#FA243C] shadow-[0_2px_6px_rgba(250,36,60,0.28)] ${className}`}
        >
          <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="#FFFFFF">
            <path d="M17.5 4.8L9.5 6.6V15.5C9 15.2 8.4 15 7.7 15C6.2 15 5 16.1 5 17.5C5 18.9 6.2 20 7.7 20C9.2 20 10.5 18.9 10.5 17.4V10.1L16.5 8.7V14.2C16 13.9 15.4 13.7 14.7 13.7C13.2 13.7 12 14.8 12 16.2C12 17.6 13.2 18.7 14.7 18.7C16.2 18.7 17.5 17.6 17.5 16.1V4.8Z" />
          </svg>
        </div>
      )

    case 'xbox':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#107C10] shadow-[0_2px_6px_rgba(16,124,16,0.28)] ${className}`}
        >
          <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="#FFFFFF" strokeWidth="1.8" />
            <path
              d="M7.5 7.8C10 9.4 13.8 13.2 16.4 16.8M16.5 7.8C14 9.4 10.2 13.2 7.6 16.8"
              stroke="#FFFFFF"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )

    case 'hbo':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-[#002BE7] shadow-[0_2px_6px_rgba(0,43,231,0.3)] ${className}`}
        >
          <span
            className="font-extrabold tracking-tight text-white select-none"
            style={{ fontSize: Math.max(9, Math.round(size * 0.34)) }}
          >
            max
          </span>
        </div>
      )

    case 'gym':
      return (
        <div
          style={wrapperStyle}
          className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(234,88,12,0.28)] ${className}`}
        >
          <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 24 24" fill="none">
            <rect x="4" y="8" width="3" height="8" rx="1.2" fill="#FFFFFF" />
            <rect x="17" y="8" width="3" height="8" rx="1.2" fill="#FFFFFF" />
            <rect x="7.5" y="10.7" width="9" height="2.6" rx="1" fill="#FFFFFF" />
          </svg>
        </div>
      )

    case 'custom':
    default: {
      const display = customEmoji?.trim() || (name.trim()[0]?.toUpperCase() || 'S')
      return (
        <div
          style={{ ...wrapperStyle, backgroundColor: customColor }}
          className={`inline-flex shrink-0 items-center justify-center text-white font-bold shadow-[0_2px_6px_rgba(0,0,0,0.16)] select-none ${className}`}
        >
          <span style={{ fontSize: Math.round(size * (customEmoji ? 0.52 : 0.44)) }}>{display}</span>
        </div>
      )
    }
  }
})
