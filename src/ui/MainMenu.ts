import * as THREE from 'three';
import type { GameContext } from '../types';

/**
 * ============ 主選單設定（想改文字、換圖、加按鈕都在這一區）============
 *
 * 換背景圖：把你的圖放到 public/menu-bg.jpg（或 .png / .webp，改下面 BG_IMAGE），
 * 有找到就會自動取代「3D 場景環繞」背景；不想要圖就刪掉該檔案即可。
 * 圖片會 cover 填滿畫面，建議 16:9、1920x1080 以上。
 */
export const MENU_CONFIG = {
  title: '真的看不到',
  subtitle: '機車大冒險',
  /** public/ 底下的自訂背景圖；檔案不存在時自動退回 3D 場景背景 */
  bgImage: 'menu-bg.jpg',
  /** 3D 背景：鏡頭繞路口的半徑 / 高度 / 每秒轉的弧度 / 注視點高度 */
  orbit: { radius: 30, height: 60, speed: 0.06, lookY: 0, fov: 50 },
  /** 3D 背景的模糊強度(px)；有自訂圖片時不套用 */
  blurPx: 5,
  version: 'v1.3',
};

export type MenuAction = 'start';
interface MenuItem {
  label: string;
  /** 有 action 才可按；沒有就是灰色預留位（之後在 onSelect 接上功能） */
  action?: MenuAction;
  note?: string;
}
/** 選單項目：之後要加「章節選擇」「設定」等，直接在這裡加一行並給 action 即可 */
const ITEMS: MenuItem[] = [
  { label: '開始遊戲', action: 'start' },
  { label: '章節選擇', note: '即將推出' },
  { label: '設定', note: '即將推出' },
  { label: '關於', note: '即將推出' },
];
// ================================================================

const CSS = `
.mm-root{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:flex-start;
  padding-left:9%;box-sizing:border-box;color:#fff;overflow:hidden;opacity:0;transition:opacity 600ms ease;pointer-events:auto}
.mm-root.on{opacity:1}
.mm-bg{position:absolute;inset:0;background-size:cover;background-position:center;z-index:0}
.mm-blur{position:absolute;inset:0;z-index:1;backdrop-filter:blur(var(--mm-blur,5px)) saturate(.85) brightness(.9);
  -webkit-backdrop-filter:blur(var(--mm-blur,5px)) saturate(.85) brightness(.9)}
.mm-shade{position:absolute;inset:0;z-index:2;
  background:linear-gradient(90deg,rgba(0,0,0,.72) 0%,rgba(0,0,0,.35) 50%,rgba(0,0,0,0) 80%),
  radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
.mm-fade{position:absolute;inset:0;z-index:5;background:#000;opacity:0;transition:opacity 500ms ease;pointer-events:none}
.mm-panel{position:relative;z-index:3;display:flex;flex-direction:column;gap:.5em;min-width:min(22em,80vw)}
.mm-sub{font-size:1.3rem;letter-spacing:.5em;color:#ffd54a;text-shadow:0 2px 10px #000;margin-left:.2em}
.mm-title{margin:0 0 .5em;font-size:clamp(3rem,8vw,6rem);font-weight:900;letter-spacing:.12em;line-height:1.1;
  text-shadow:0 4px 24px rgba(0,0,0,.85)}
.mm-menu{display:flex;flex-direction:column;gap:.7em;align-items:stretch}
.mm-btn{font:inherit;color:#fff;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.7);border-radius:.5em;
  padding:.6em 1.4em;font-size:1.5rem;letter-spacing:.3em;text-align:left;cursor:pointer;display:flex;
  justify-content:space-between;align-items:center;gap:1em;transition:background .15s,color .15s,transform .15s,border-color .15s}
.mm-btn:hover:not(:disabled),.mm-btn:focus-visible:not(:disabled){background:#ffd54a;color:#000;border-color:#ffd54a;transform:translateX(8px);outline:none}
.mm-btn:disabled{opacity:.4;cursor:not-allowed}
.mm-btn small{font-size:.6em;letter-spacing:.1em;opacity:.9}
.mm-ver{position:absolute;right:2%;bottom:3%;z-index:3;font-size:.9rem;opacity:.7;letter-spacing:.1em}
`;

/** 顯示主選單，玩家按「開始遊戲」後 resolve（此時畫面已淡成全黑，可直接接遊戲流程）。 */
export function showMainMenu(ctx: GameContext): Promise<MenuAction> {
  const { world, rig } = ctx;
  const root = document.getElementById('ui')!;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const el = document.createElement('div');
  el.className = 'mm-root clickable'; // #ui > * 預設 pointer-events:none，clickable 才收得到點擊
  el.style.setProperty('--mm-blur', `${MENU_CONFIG.blurPx}px`);
  el.innerHTML = `
    <div class="mm-bg"></div><div class="mm-blur"></div><div class="mm-shade"></div>
    <div class="mm-panel">
      <div class="mm-sub"></div><h1 class="mm-title"></h1><div class="mm-menu"></div>
    </div>
    <div class="mm-ver"></div><div class="mm-fade"></div>`;
  (el.querySelector('.mm-sub') as HTMLElement).textContent = MENU_CONFIG.subtitle;
  (el.querySelector('.mm-title') as HTMLElement).textContent = MENU_CONFIG.title;
  (el.querySelector('.mm-ver') as HTMLElement).textContent = MENU_CONFIG.version;
  root.appendChild(el);

  // 自訂背景圖：存在才用（vite dev 對不存在的檔會回 html，所以要檢查 content-type）
  const bg = el.querySelector('.mm-bg') as HTMLElement;
  const blur = el.querySelector('.mm-blur') as HTMLElement;
  let customBg = false;
  fetch(`${import.meta.env.BASE_URL}${MENU_CONFIG.bgImage}`, { method: 'HEAD' })
    .then((r) => {
      if (r.ok && (r.headers.get('content-type') ?? '').startsWith('image/')) {
        customBg = true;
        bg.style.backgroundImage = `url(${import.meta.env.BASE_URL}${MENU_CONFIG.bgImage})`;
        blur.style.display = 'none';
      }
    })
    .catch(() => undefined);

  // 3D 背景：晴天路口 + 慢速環繞鏡頭
  world.rebuild({ island: false, crosswalkRetreat: false, guideLine: false, education: false });
  world.setSignal('green');
  const o = MENU_CONFIG.orbit;
  let ang = Math.PI * 0.25;
  const off = ctx.onUpdate((dt) => {
    if (customBg) return;
    ang += dt * o.speed;
    rig.set({
      pos: new THREE.Vector3(Math.sin(ang) * o.radius, o.height, Math.cos(ang) * o.radius),
      lookAt: new THREE.Vector3(0, o.lookY, 0),
      fov: o.fov,
      roll: 0,
    });
  });

  return new Promise<MenuAction>((resolve) => {
    const menu = el.querySelector('.mm-menu') as HTMLElement;
    const select = (action: MenuAction) => {
      el.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = true));
      (el.querySelector('.mm-fade') as HTMLElement).style.opacity = '1';
      setTimeout(() => {
        off();
        ctx.ui.setBlack(true); // 交棒給遊戲流程，避免閃一下
        el.remove();
        style.remove();
        resolve(action);
      }, 520);
    };
    for (const it of ITEMS) {
      const b = document.createElement('button');
      b.className = 'mm-btn';
      b.textContent = it.label;
      if (it.action) {
        const a = it.action;
        b.addEventListener('click', () => select(a));
      } else {
        b.disabled = true;
        if (it.note) {
          const s = document.createElement('small');
          s.textContent = it.note;
          b.appendChild(s);
        }
      }
      menu.appendChild(b);
    }
    (menu.querySelector('button:not(:disabled)') as HTMLElement | null)?.focus({ preventScroll: true });
    requestAnimationFrame(() => el.classList.add('on'));
  });
}
