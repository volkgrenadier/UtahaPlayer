import React from 'react'

const icons = {
  moon: 'M20.9 13a9 9 0 1 1-9.8-9.9A7.5 7.5 0 0 0 20.9 13Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M20 4l-1.5 1.5m-13 13L4 20',
  pulse: 'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
  framePrev: 'M3.5 5h17v14h-17z M9 9v6m6-6-4 3 4 3z',
  frameNext: 'M3.5 5h17v14h-17z M15 9v6M9 9l4 3-4 3z',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z',
  note: 'M9 18V5l11-2v13M9 8.5l11-2 M9 18c0 1.7-1.6 3-3.6 3S2 19.9 2 18.3s1.4-2.8 3.5-2.8c1.6 0 3.5.7 3.5 2.5z M20 16c0 1.6-1.5 2.8-3.5 2.8S13 17.8 13 16.2s1.6-2.7 3.6-2.7S20 14.4 20 16z',
  film: 'M3 5h18v14H3z M3 9.5h18 M7 5l2.5 4.5M13 5l2.5 4.5',
  image: 'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15.5 8.5h.01',
  history: 'M3 12a9 9 0 1 0 2.6-6.4L3 8 M3 3.5V8h4.5 M12 7v5l3.5 2',
  heart:
    'M20.8 5.8a5.1 5.1 0 0 0-7.3 0L12 7.4l-1.6-1.6a5.1 5.1 0 0 0-7.3 7.2l8.9 8.1 8.8-8.1a5.1 5.1 0 0 0 0-7.2z',
  settings:
    'm10 3-.6 2-2 .9-2-.6-2 3.4 1.5 1.6v2.8L3.4 15l2 3.5 2-.5 2 1 .6 2h4l.6-2 2-1 2 .5 2-3.5-1.5-1.9v-2.7l1.5-1.7-2-3.4-2 .6-2-.9L14 3z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  folderPlus: 'M3 7V5h6l2 2h10v12H3z M12 10v6m-3-3h6',
  search: 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l5.5 5.5',
  play: 'M7 4.5 20 12 7 19.5z',
  pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
  next: 'M5 5l10 7-10 7z M18 5v14',
  prev: 'M19 5 9 12l10 7z M6 5v14',
  left: 'm14.5 5-7 7 7 7',
  right: 'm9.5 5 7 7-7 7',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'M20 12H5m6-6-6 6 6 6',
  down: 'm6 9 6 6 6-6',
  disc: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M14.2 12a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0z M6.2 10.8a6 6 0 0 1 4.8-4.6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 6.5V12l3.8 2',
  feather: 'M3 21 14.5 9.5 M6.5 17C4.5 9.5 13 3 21 3c-1 8-5 15.5-14.5 14z',
  split: 'M3 4h18v16H3z M12 4v16 M15 9h3.5M15 12h3.5M15 15h2.5',
  list: 'M9 6h12M9 12h12M9 18h12 M3.5 6h1M3.5 12h1M3.5 18h1',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  check: 'm4 12 5 5L20 6',
  x: 'M5 5l14 14M19 5 5 19',
  plus: 'M12 4v16M4 12h16',
  vol: 'M3 9h4l5-5v16l-5-5H3z M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  repeat: 'M4 10V8q0-3 3-3h11l-2-2m2 2-2 3 M20 14v2q0 3-3 3H6l2-3m-2 3 2 2',
  shuffle: 'M3 5h3c5 0 6 14 11 14h4m-3-3 3 3-3 3 M3 19h3c2 0 4-3 5-5m2-5c2-3 3-4 5-4h3m-3-3 3 3-3 3',
  focus: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  lyrics: 'M4 4h16v13h-8l-4.5 3.5V17H4z M8 8.5h8M8 12.5h5.5',
  sliders: 'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11 M8 3v6m5 0v6m-7 0v6',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  bookmark: 'M6 3h12v18l-6-4.2L6 21z',
  edit: 'M4 16 16 4l4 4L8 20l-5 1z M14 6l4 4',
  crop: 'M6 2v16h16 M2 6h16v16',
  rotate: 'M4 10a8 8 0 1 1 .5 7 M4 4v6h6',
  flip: 'M12 2v20 M3 18l5-12v12z M21 18 16 6v12z',
  text: 'M3 5h18M12 5v15m-5 0h10',
  brush: 'M8 15 18 3l3 3-12 11z M8 15c-5-2-3 4-6 6 5 1 9-1 7-5',
  undo: 'M8 4 3 9l5 5 M4 9h9a6 6 0 0 1 0 12',
  redo: 'm16 4 5 5-5 5 M20 9h-9a6 6 0 0 0 0 12',
  compare: 'M3 4h18v16H3z M12 2v20',
  save: 'M3 3h15l3 3v15H3z M7 3v6h10V3 M7 21v-8h10v8',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
  upload: 'M12 17V4m-5 5 5-5 5 5 M4 16v5h16v-5',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 11v6m0-9.5v.2',
  link: 'm10 14 4-4m-5 1L7 13a3.5 3.5 0 0 0 5 5l3-3m0-2 2-2a3.5 3.5 0 0 0-5-5l-3 3',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  layers: 'm12 3 10 6-10 6L2 9z M3 13l9 5 9-5 M3 17l9 5 9-5',
  trash: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15',
  folder: 'M3 6h6l2 2h10v12H3z',
  keyboard: 'M2 5h20v14H2z M5 9h1m3 0h1m3 0h1m3 0h1 M7 14h10',
  panel: 'M3 4h18v16H3z M9 4v16',
  slide: 'M3 3h18v13H3z M12 16v5m-4 0 4-3 4 3',
  zoom: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l6 6 M7 10h6m-3-3v6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',
  stack: 'M4 3h5v18H4z M12 6l4-1 4 15-4 1z',
  pin: 'M9 4h6l-1 6 3 3v2H7v-2l3-3z M12 15v6',
  minimize: 'M5 12h14',
  maximize: 'M5 5h14v14H5z',
  restore: 'M7 9h10v10H7z M9 9V6h9v9h-3'
}

export default function Icon({ name, size = 17 }) {
  const filled = name === 'play' || name === 'pause'
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name] || icons.disc} />
    </svg>
  )
}
