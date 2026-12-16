const smooth=(a,b,value)=>{const t=Math.max(0,Math.min(1,(value-a)/(b-a)));return t*t*(3-2*t);};
// INDEX only navigates and selects. It has no player or click callback.
export function createIndexSelection({travel}){
  let selection=null;
  return {
    select(project,destination,plane){selection={project,destination,plane,reveal:0};travel(destination);},
    update({mode,progress,flight,galleryStop,velocity}){
      if(!selection)return;
      if(mode!=='explore'||galleryStop!==selection.destination){selection=null;return;}
      const remaining=Math.abs(progress-selection.destination);
      selection.reveal=(1-smooth(40,600,remaining))*(1-smooth(8,45,Math.abs(velocity)));
      if(!flight&&remaining<=.05&&Math.abs(velocity)<=.01)selection.reveal=1;
    },
    snapshot:()=>selection?{...selection}:null
  };
}
