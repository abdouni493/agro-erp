import { useId } from 'react';

/** Layered print of terraced farmland. The palette follows the active theme. */
export function Fieldscape() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="fieldscape" aria-hidden="true" viewBox="0 0 640 410" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id={id + 'sky'} x2="0.9" y2="1">
          <stop stopColor="rgb(var(--land-sky))" />
          <stop offset="1" stopColor="rgb(var(--land-haze))" />
        </linearGradient>
        <pattern
          id={id + 'hatch'}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0V6" stroke="rgb(var(--land-sun))" opacity=".26" />
        </pattern>
        <g id={id + 'tree'} fill="rgb(var(--land-deep))">
          <path d="M-2 0h4l-1-16h-2z" />
          <path d="M0-42C-3-38-7-20-6-14s11 6 12 0S3-38 0-42Z" />
        </g>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0h640v410H0z" />
      <circle cx="477" cy="100" r="44" fill="rgb(var(--land-sun))" />
      <g fill="none" stroke="rgb(var(--land-sun))" opacity=".3">
        <circle cx="477" cy="100" r="51" />
        <circle cx="477" cy="100" r="57" />
      </g>
      <path d="M0 215Q115 101 219 167T432 151Q543 91 640 142V410H0Z" fill="rgb(var(--land-haze))" />
      <path d="M0 182Q119 127 260 204T525 189Q595 158 640 160V410H0Z" fill="rgb(var(--land-olive))" />
      <path d="M0 182Q119 127 260 204T525 189Q595 158 640 160V410H0Z" fill={`url(#${id}hatch)`} />
      <path d="M0 245Q92 227 175 194T374 197Q467 235 640 182V410H0Z" fill="rgb(var(--land-gold))" />
      <g fill="none" stroke="rgb(var(--land-olive))" strokeWidth="2">
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            d={`M-30 ${250 + i * 9}Q80 ${230 + i * 7} 175 ${199 + i * 4}T375 ${202 + i * 3}Q470 ${241 + i * 2} 665 ${180 + i * 4}`}
          />
        ))}
      </g>
      <g>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <use
            key={i}
            href={'#' + id + 'tree'}
            transform={`translate(${300 + i * 11} ${176 + i * 2}) scale(${0.43 + (i % 3) * 0.1})`}
          />
        ))}
      </g>
      <path d="M0 224C156 200 299 330 458 287Q573 246 640 256V410H0Z" fill="rgb(var(--land-mid))" />
      <g fill="none" stroke="rgb(var(--land-light))" strokeWidth="2.5" opacity=".75">
        {Array.from({ length: 20 }, (_, i) => (
          <path
            key={i}
            d={`M-10 ${228 + i * 9}C150 ${197 + i * 11} 292 ${337 + i * 9} 459 ${293 + i * 5}Q574 ${251 + i * 3} 650 ${260 + i * 3}`}
          />
        ))}
      </g>
      <path d="M170 410C320 326 456 378 640 266V410Z" fill="rgb(var(--land-deep))" />
      <g fill="none" stroke="rgb(var(--land-light))" opacity=".52">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={`M${170 + i * 28} 415C${325 + i * 13} 330 ${450 + i * 13} 385 655 ${267 + i * 5}`} />
        ))}
      </g>
    </svg>
  );
}
