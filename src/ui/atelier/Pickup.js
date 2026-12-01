import React, { memo, useId } from 'react'

export default memo(function Pickup() {
  const id = useId().replace(/:/g, '')
  return (
    <>
      <svg viewBox="0 0 130 200" aria-hidden="true" className="arm-bearing">
        <defs>
          <linearGradient id={id + '-machined'} x1="0" y1="0" x2="1" y2=".85">
            <stop stopColor="#f6f2f8" />
            <stop offset=".3" stopColor="#cbc4d4" />
            <stop offset=".6" stopColor="#6e667c" />
            <stop offset="1" stopColor="#b4acc0" />
          </linearGradient>
          <radialGradient id={id + '-bearing'} cx=".34" cy=".21" r=".84">
            <stop stopColor="#9e96aa" />
            <stop offset=".5" stopColor="#433c50" />
            <stop offset="1" stopColor="#15111d" />
          </radialGradient>
          <linearGradient id={id + '-weight'}>
            <stop stopColor="#1d1828" />
            <stop offset=".3" stopColor="#b6aec4" />
            <stop offset=".55" stopColor="#efeaf5" />
            <stop offset="1" stopColor="#282236" />
          </linearGradient>
        </defs>
        <circle cx="94" cy="28.7" r="22" fill="#0d0b14" />
        <circle
          cx="94"
          cy="28"
          r="21.4"
          fill={'url(#' + id + '-machined)'}
          stroke="#4c445a"
          strokeWidth=".5"
        />
        <circle
          cx="94"
          cy="28"
          r="18.6"
          fill={'url(#' + id + '-bearing)'}
          stroke="#c4bcd0"
          strokeWidth=".5"
        />
        <circle cx="94" cy="28" r="12.6" fill="#14101d" stroke="#b0a8be" strokeWidth=".45" />
        <g transform="translate(120.2 108)">
          <ellipse cy="1" rx="4.4" ry="5.6" fill="#2b2436" />
          <rect x="-2.9" y="-7.8" width="5.8" height="12" rx="2" fill={'url(#' + id + '-weight)'} />
        </g>
      </svg>
      <svg viewBox="0 0 130 200" aria-hidden="true" className="tonearm">
        <rect x="92" y=".4" width="4.1" height="30" rx="1.7" fill={'url(#' + id + '-machined)'} />
        <rect
          x="86.8"
          y="2.4"
          width="14.5"
          height="12.7"
          rx="2.1"
          fill={'url(#' + id + '-weight)'}
          stroke="#5c536a"
          strokeWidth=".55"
        />
        <circle cx="94" cy="28" r="9.3" fill={'url(#' + id + '-weight)'} stroke="#1e1928" strokeWidth=".85" />
        <circle cx="94" cy="28" r="6.8" fill={'url(#' + id + '-machined)'} />
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M94 30.6c-.5 18.7-4.4 41.8-2.8 65.2.7 9.9 4 15.8 1.3 23.4-1.9 5.3-6.5 8.9-14.4 14.1l-28.9 19.4"
            stroke="#473f56"
            strokeWidth="4.8"
          />
          <path
            d="M93.7 30.6c-.5 18.7-4.4 41.8-2.8 65.2.7 9.9 4 15.8 1.3 23.4-1.9 5.3-6.5 8.9-14.4 14.1l-28.9 19.4"
            stroke="#dcd6e6"
            strokeWidth="3.4"
          />
          <path
            d="M92.8 31.2c-.5 18.4-4.4 41.3-2.8 64.8.7 9.9 4 15.6 1.4 23-1.9 5-6.4 8.5-14.1 13.7l-28.3 19.2"
            stroke="#ffffff"
            strokeWidth="1"
          />
        </g>
        <g transform="translate(49 151) rotate(34)">
          <path
            d="M-3.3-6.5h6.6v8.4h-6.6z"
            fill={'url(#' + id + '-machined)'}
            stroke="#564e64"
            strokeWidth=".55"
          />
          <path
            d="M-2.8 20.3h5.2l-.1 4.5-2.8 2.2-2.6-1.7z"
            fill="#cf334d"
            stroke="#f8f5fa"
            strokeWidth=".55"
          />
          <path d="M-.9 24.7l.5 3.2 1-3.2" fill="#f8f5fa" />
          <path
            d="M-4.6-.3l4.3-1.1 4.6 1 1.7 5-.8 16.9-1.7 1.2-8.1-.6-1.7-1.9.2-15.5z"
            fill="#9e1f37"
            stroke="#f8f5fa"
            strokeWidth=".55"
          />
        </g>
      </svg>
    </>
  )
})
