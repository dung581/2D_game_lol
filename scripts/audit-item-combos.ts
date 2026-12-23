import {STYLES,baseline,duel} from './selfplay-arena';
const pairs=['yasuo','yone','irelia','karma'] as const;
const full={doran:true,doranHelmet:true,bootsAgility:true};
const control={doran:true,bootsAgility:true};
let winFull=0,winControl=0,marginFull=0,marginControl=0,n=0;
for(const c of pairs)for(let repeat=0;repeat<4;repeat++){
 const seed=21000+repeat*100+ pairs.indexOf(c);
 const a=duel(c,'shen',STYLES[3],baseline('shen'),seed,false,{stock:99,rightGear:control});
 const b=duel(c,'shen',STYLES[3],baseline('shen'),seed,false,{stock:99,rightGear:full});
 winFull+=Number(b.winner==='defender');winControl+=Number(a.winner==='defender');marginFull+=b.defenderHp-b.challengerHp;marginControl+=a.defenderHp-a.challengerHp;n++;
 console.log(c,seed,a.winner,b.winner,a.defenderHp-a.challengerHp,b.defenderHp-b.challengerHp);
}
console.log({n,winControl,winFull,averageMarginControl:marginControl/n,averageMarginFull:marginFull/n});
