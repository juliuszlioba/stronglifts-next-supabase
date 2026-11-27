import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** The BrandMark barbell, full-bleed: iOS rounds the corners itself. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#c5f23c',
        }}
      >
        <svg width={104} height={104} viewBox="0 0 24 24" fill="none" stroke="#132000" strokeWidth={2.6} strokeLinecap="round">
          <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" />
        </svg>
      </div>
    ),
    size,
  )
}
