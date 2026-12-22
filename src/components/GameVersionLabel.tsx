import packageInfo from '../../package.json';

export const GAME_VERSION = `v${packageInfo.version}`;
const revision = import.meta.env?.VITE_RUNETERA_BUILD_SHA;
export const GAME_BUILD_LABEL = typeof revision==='string' && /^[a-f0-9]{7}$/i.test(revision)
  ? `${GAME_VERSION} · ${revision}` : GAME_VERSION;

export function GameVersionLabel({location,className=''}:{location:'title'|'settings'|'game';className?:string}) {
  return <span data-game-version={location} title={`Phiên bản ${GAME_BUILD_LABEL}`}
    className={`pointer-events-none select-none whitespace-nowrap text-[10px] font-mono-num leading-none text-slate-300/80 drop-shadow-[0_1px_2px_#020617] ${className}`}>{GAME_BUILD_LABEL}</span>;
}
