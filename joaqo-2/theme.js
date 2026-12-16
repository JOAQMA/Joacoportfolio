// Interface colors and the independently preserved atmospheric reference palette.
// Direct illuminated-pixel samples, recorded below. No reference scenery is used.
export const referenceSamples={
  accent:{file:'Screenshot 1.png',pixel:[450,235],hex:'#1125C4'},
  secondary:{file:'Screenshot 2.png',pixel:[160,20],hex:'#7627C4'},
  tertiary:{file:'Screenshot 1.png',pixel:[1178,138],hex:'#2B4C5E'}
};
export const theme={accent:'#397BFF',interface:'#397BFF',secondary:referenceSamples.secondary.hex,tertiary:referenceSamples.tertiary.hex};
export const distantBackground={
  enabled:true,
  backgroundColor:'#000000',
  // UI readability changes must never recolor the approved aurora.
  palette:{shadow:referenceSamples.accent.hex,dark:referenceSamples.accent.hex,main:referenceSamples.accent.hex,highlight:referenceSamples.accent.hex},
  // Preserve the approved cloud's linear luminance at each color-ramp stop.
  paletteLuminance:{shadow:.0074460341,dark:.0517998325,main:.1567772863,highlight:.2389260281},
  opacity:.11,saturation:.88,luminanceCeiling:.18,
  horizontalSpread:1.55,verticalSpread:.92,
  coverageScale:.76,
  shapeWarp:.42,edgeDistortion:.30,shapeFrequency:2.6,pocketStrength:.55,
  grainIntensity:.46875,grainScale:3075,colorGrain:.225,
  maskBlackPoint:.20,maskWhitePoint:.90,
  highlightSaturationBoost:.12,
  apparentScaleChange:.28,
  distance:8000,worldPosition:[-3300,100],
  referenceFov:50,referenceAspect:16/9,
  cloudIntensity:.40,cloudScale:2.0,falloff:1.8,seed:2.7,
  progressionDistance:28200,aboutStart:22500,aboutDimmer:.85
};
export function applyTheme(){for(const [name,color] of Object.entries(theme))document.documentElement.style.setProperty('--joaqo-'+name,color);}
