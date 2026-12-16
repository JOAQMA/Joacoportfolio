// Arrive before the first of the three planes, outside its near fade range.
// Every preview remains ahead along the unchanged 500-unit gallery spacing within each cycle.
export function galleryDestination(tiles,project){
  const first=tiles.find(tile=>tile.project===project);
  return first?Math.max(0,first.id*500-200):null;
}
export function galleryIndexOpacity(progress,aboutStart,cycleLength){
  if(cycleLength&&progress>cycleLength-2000){
    const t=Math.max(0,Math.min(1,(progress-(cycleLength-2000))/1500));
    return t*t*(3-2*t);
  }
  // Finish before ABOUT's primary window, identically in either direction.
  const t=Math.max(0,Math.min(1,(progress-(aboutStart-2600))/1200));
  return 1-t*t*(3-2*t);
}
