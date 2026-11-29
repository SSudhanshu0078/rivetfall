// Colour schemes: one sky-and-rock palette per contract's time of day, and the fixed colours of
// materials and effects every scene shares.

export const SKIES = {
  dusk: { top: '#1b2745', mid: '#c96a48', bottom: '#f2bf7a', sun: '#ffe0a3', sunY: 0.62, far: '#5d4560', near: '#3a2c43', haze: 'rgba(255,190,130,0.16)', rock: '#8a6249', rockDark: '#4f3a30', rockLight: '#b38463', grass: '#7f8b3a', water: '#2a5466' },
  noon: { top: '#2f73b8', mid: '#79b2d9', bottom: '#cfe6ef', sun: '#fff7dc', sunY: 0.18, far: '#8aa7bb', near: '#6f8e8a', haze: 'rgba(255,255,255,0.18)', rock: '#b4714a', rockDark: '#7a4630', rockLight: '#d99a6a', grass: '#9ba44c', water: '#2f6f8c' },
  overcast: { top: '#4b5560', mid: '#8b8f92', bottom: '#c4bdae', sun: '#f3eee0', sunY: 0.3, far: '#767b84', near: '#585d65', haze: 'rgba(230,225,214,0.2)', rock: '#6f675e', rockDark: '#47413b', rockLight: '#958b7e', grass: '#6c7743', water: '#3d5560' },
  dawn: { top: '#27355f', mid: '#a7769a', bottom: '#f3b38c', sun: '#ffe7c0', sunY: 0.7, far: '#6a6487', near: '#454160', haze: 'rgba(255,200,170,0.15)', rock: '#8e8274', rockDark: '#57504a', rockLight: '#b5a794', grass: '#8a9a50', water: '#35587a' },
};

export const MATERIAL_COLOURS = {
  wood: { body: '#c08a50', dark: '#7f5530', light: '#e0b47a' },
  steel: { body: '#5d6f82', dark: '#2f3a46', light: '#9fb4c7' },
  road: { body: '#3d3b3d', dark: '#1f1e20', light: '#6e6a66', stripe: '#f1c246' },
  rope: { body: '#b89466', dark: '#6f5636', light: '#e0c799' },
  spring: { body: '#a9b3bb', dark: '#4f5a63', light: '#e4ecf1' },
  piston: { body: '#b8432f', dark: '#4a1f18', light: '#e8836a', stripe: '#f1c246' },
};

/** Stress colour from calm to breaking: cool, then amber, then hot red. */
export function stressColour(ratio) {
  const r = Math.max(0, Math.min(1, ratio));
  if (r < 0.25) return mix([86, 170, 214], [120, 200, 110], r / 0.25);
  if (r < 0.5) return mix([120, 200, 110], [245, 190, 60], (r - 0.25) / 0.25);
  return mix([245, 190, 60], [235, 60, 40], Math.min(1, (r - 0.5) / 0.4));
}

function mix(a, b, t) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}
