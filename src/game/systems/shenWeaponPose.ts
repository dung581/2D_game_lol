// Visual state only; the complete new body sheets contain their own weapons.
export type ShenWeaponPose = 'sheathed' | 'steel' | 'spirit';
export function shenWeaponPose(stacks:number,inBasic:boolean,lastSwingEmpowered?:boolean):ShenWeaponPose {
  if(inBasic)return (lastSwingEmpowered??stacks>0)?'spirit':'steel';
  return stacks>0?'spirit':'sheathed';
}
