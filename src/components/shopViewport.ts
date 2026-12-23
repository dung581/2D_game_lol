/** Reserve HUD space above, and keep the touch combat cluster accessible below. */
export function shopViewportInsets(height:number,hudBottom:number,touch:boolean):{top:number;bottom:number} {
 const h=Math.max(1, height);
 const top=Math.min(h-1,Math.max(12,Math.ceil(hudBottom)+16));
 const bottom=Math.min(Math.max(0,h-top-1),touch?Math.max(12,Math.round(h*.25)):16);
 return {top,bottom};
}
