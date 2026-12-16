// A readable interface-blue copy of the supplied native 32×32 cursor retains its shape,
// alpha and CSS fingertip hotspot (8,0). No DOM overlay, scaling, or reticle.
export function createCustomCursor(element){
  const fine=matchMedia('(hover: hover) and (pointer: fine)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let image=false;
  element?.remove();
  const eligible=()=>fine.matches&&!reduced.matches;
  return{setImageHovered(value){image=!!value;},snapshot:()=>({eligible:eligible(),mode:eligible()?'supplied-native':'system',image,asset:'./assets/cursor-interface-blue.cur',size:[32,32],hotspot:[8,0]})};
}
