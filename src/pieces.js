const base = '<path d="M12 35 Q24 33 36 35 L39 40 Q40 42 37 42 H11 Q8 42 9 40 Z"/>'
const band = '<path class="line" d="M13 35 Q24 33 35 35"/>'

const paths = {
  p: `<path d="M10 41 Q10 34 17 31 Q20 28 20 23 L17 23 Q15 23 15 21 Q15 19 17 19 L19 19 A7.5 7.5 0 1 1 29 19 H31 Q33 19 33 21 Q33 23 31 23 H28 Q28 28 31 31 Q38 34 38 41 Z"/>
      <path class="line" d="M19 23 H29"/>`,
  r: `<path d="M10 6 H16 V11 H21 V6 H27 V11 H32 V6 H38 V16 L33 20 V32 L37 36 V38 H11 V36 L15 32 V20 L10 16 Z"/>
      <path d="M10 36 H38 L40 42 H8 Z"/>
      <path class="line" d="M12 16 H36 M16 20 H32 M16 32 H32 M12 36 H36"/>`,
  n: `<path d="M12 36 Q12 30 21 25 Q27 21 25 17 Q23 22 17 23 L12 28 Q9 29 6 24 L13 13 L17 11 L16 5 L22 9 L26 5 L26 9 Q40 12 39 37 Z"/>
      <path class="line" d="M26 10 Q36 16 34 32 M11 23 L12 22"/>
      <circle class="eye" cx="18.5" cy="15.5" r="1.6"/>
      ${base}${band}`,
  b: `<circle cx="24" cy="6" r="3"/>
      <path d="M24 9 Q5 23 18 29 L15 35 H33 L30 29 Q43 23 24 9 Z"/>
      <path class="line" d="M18 29 Q24 27 30 29 M30 15 L24 22"/>
      <path d="M24 34 Q30 34 35 37 L41 38 L40 42 Q30 43 24 40 Q18 43 8 42 L7 38 L13 37 Q18 34 24 34 Z"/>
      <path class="line" d="M16 35 Q24 32 32 35"/>`,
  q: `<path d="M13 34 L6 15 L16 24 L14 10 L21 22 L24 7 L27 22 L34 10 L32 24 L42 15 L35 34 L37 38 H11 Z"/>
      ${[ [6,14], [14,9], [24,6], [34,9], [42,14] ].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="2.5"/>`).join('')}
      <path class="line" d="M13 30 Q24 26 35 30"/>
      ${base}${band}`,
  k: `<path d="M24 3 V13 M20 6.5 H28" stroke-width="3"/>
      <path d="M24 26 C12 7 36 7 24 26 Z"/>
      <path d="M13 36 L12 30 C-3 13 16 10 24 26 C32 10 51 13 36 30 L35 36 Z"/>
      <path class="line" d="M13 30 Q24 25 35 30"/>
      ${base}${band}`,
}

export function pieceSvg({ type, color }) {
  return `<svg aria-hidden="true" viewBox="0 0 48 48" class="piece ${color}" fill="var(--body)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${paths[type]}</svg>`
}
