import {CHAMPS,STYLES,baseline,duel} from './selfplay-arena';
const summary:Record<string,{equipped:number;none:number;timeouts:number;matches:number}>=Object.fromEntries(CHAMPS.map(c=>[c,{equipped:0,none:0,timeouts:0,matches:0}]));
for(const left of CHAMPS)for(const right of CHAMPS)if(left!==right){
 const style=STYLES[3],seed=1123+CHAMPS.indexOf(left)*100+CHAMPS.indexOf(right);
 const a=duel(left,right,style,baseline(right),seed,false,{equipped:false,stock:99});
 const b=duel(left,right,style,baseline(right),seed,false,{equipped:true,stock:99});
 const score=(r:typeof a)=>r.defenderHp-r.challengerHp+(r.winner==='defender'?.5:r.winner==='challenger'?-.5:0);
 summary[right].equipped+=score(b);summary[right].none+=score(a);summary[right].timeouts+=Number(b.winner==='timeout');summary[right].matches++;
 console.log(left,right,a.winner,b.winner,b.seconds,b.challengerHp,b.defenderHp);
}
console.log(JSON.stringify(summary,null,2));
