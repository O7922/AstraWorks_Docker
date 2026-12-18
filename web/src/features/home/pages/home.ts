import { ScheduleCard }  from '../components/ScheduleCard';
import { EventCard }     from '../components/EventCard';
import { SearchBar }     from '../components/SearchBar';
import { CategoryRow, type CategoryItem } from '../components/CategoryRow';
import { MapPreview }    from '../components/MapPreview';
import { BottomNav }     from '../components/BottomNav';
import { getNextSchedule, getTodayEvents, refreshEvents } from '../lib/schedule';
import { mountHomeMascot } from '../lib/mascot';
import { goMap, MAP_MODE_GUIDE } from '../../../lib/mapNav';
import { icon } from '../../../lib/icons';

// 真ん中のカテゴリボタン。押すと 3Dマップ(iframe) に { type: "astra:focus", name } を送り、
// マップ側が検索と同じ動き（ピン＋赤枠＋カメラ移動）をする。name は施設名(places.name)
// 全角/半角のカッコや空白の違いはマップ側で吸収される
const CATEGORIES: CategoryItem[] = [
  { label: 'レストラン',               icon: icon('utensils'), place: 'FOODS FUU' },
  { label: 'バス停(八王子行)',         icon: icon('bus'), place: 'バス停（八王子行）' },
  { label: 'バス停(八王子みなみ野行)', icon: icon('bus'), place: 'バス停（八王子みなみ野行）' },
  { label: '図書館',                   icon: icon('book'), place: '図書館棟' },
];

export function renderHome(root: HTMLElement): void {
  root.innerHTML = `
    <main class="mx-auto max-w-md md:max-w-2xl lg:max-w-4xl px-4 pt-4 pb-44 space-y-3">
      <div id="schedule-slot"></div>
      <div id="event-slot"></div>
      ${SearchBar()}
      <div id="category-slot">${CategoryRow(CATEGORIES)}</div>
      <p id="category-msg" class="hidden -mt-1 px-3 py-1.5 rounded-lg bg-brand-50 text-xs text-brand-700"></p>
      ${MapPreview()}
    </main>
    ${BottomNav([
      { label: 'ホーム',   icon: icon('home', '1.5em'), active: true,  href: '../home/index.html' },
      { label: 'マップ',   icon: icon('map', '1.5em'),  active: false, href: '../map/3Dmap.html' },
      { label: 'イベント', icon: icon('calendar', '1.5em'), active: false, href: '../event/event.html' },
      { label: '設定',     icon: icon('settings', '1.5em'), active: false, href: '../settings/settings.html' },
    ])}
  `;

  // 上2枚のカードだけ再描画（3Dマップのiframeは作り直さない）
  const scheduleSlot = root.querySelector<HTMLElement>('#schedule-slot')!;
  const eventSlot    = root.querySelector<HTMLElement>('#event-slot')!;
  let eventsExpanded = false; // 本日のイベントの開閉状態（再描画しても保持）
  const refresh = () => {
    const now = new Date();
    scheduleSlot.innerHTML = ScheduleCard(getNextSchedule(now), now);
    eventSlot.innerHTML    = EventCard(getTodayEvents(now), now, eventsExpanded);
  };
  // イベントをAPIから取り直してから再描画
  const reload = async () => { await refreshEvents(); refresh(); };
  refresh();                                          // まず時間割だけで表示
  reload();                                           // イベントが届いたら描き直す
  mountHomeMascot();                                  // はちナビくん
  setInterval(refresh, 30_000);                       // 時間経過で次の予定へ切替
  setInterval(reload, 60_000);                        // 他の端末で追加・削除されたイベントを反映
  window.addEventListener('pageshow', reload);        // 戻るボタン(bfcache)で戻った時
  window.addEventListener('storage', refresh);        // 別タブで時間割を編集した時
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reload(); });

  // ---------- カテゴリ → 3Dマップ(iframe)に場所を表示 ----------
  // 埋め込みテスト(外側HTML)と同じ仕様: astra:focus / astra:focus-clear / astra:map-ready
  const categorySlot = root.querySelector<HTMLElement>('#category-slot')!;
  const categoryMsg  = root.querySelector<HTMLElement>('#category-msg')!;
  const mapFrame = () => root.querySelector<HTMLIFrameElement>('iframe');
  let activeCategory: string | null = null;   // 選択中のボタン(マップの準備完了時に送り直す)

  const post = (msg: object) => mapFrame()?.contentWindow?.postMessage(msg, location.origin);
  const setMsg = (text: string) => {
    categoryMsg.textContent = text;
    categoryMsg.classList.toggle('hidden', !text);
  };

  // マップ側の準備完了通知。再読み込み時などに選択中の場所を送り直す
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin) return;
    if (e.source !== mapFrame()?.contentWindow) return;
    if (e.data?.type !== 'astra:map-ready' || !activeCategory) return;
    const cat = CATEGORIES.find(c => c.label === activeCategory);
    if (cat) post({ type: 'astra:focus', name: cat.place });
  });

  function selectCategory(label: string) {
    if (activeCategory === label) {          // もう一度押したら解除
      activeCategory = null;
      categorySlot.innerHTML = CategoryRow(CATEGORIES);
      setMsg('');
      post({ type: 'astra:focus-clear' });
      return;
    }
    const cat = CATEGORIES.find(c => c.label === label);
    if (!cat) return;
    activeCategory = label;
    categorySlot.innerHTML = CategoryRow(CATEGORIES, label);
    setMsg(`${cat.place}をマップに表示しています（もう一度押すと解除）`);
    mapFrame()?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    post({ type: 'astra:focus', name: cat.place });
  }

  // クリック委譲: data-nav 属性を持つ要素のクリックを遷移に変換
  root.addEventListener('click', (e) => {
    const cat = (e.target as HTMLElement).closest<HTMLElement>('[data-category]');
    if (cat) { selectCategory(cat.dataset.category!); return; }
    // 「ここへのルートを案内」→ 3Dマップを道案内モードで開く
    const guide = (e.target as HTMLElement).closest<HTMLElement>('[data-guide-place]');
    if (guide) { goMap(MAP_MODE_GUIDE, guide.dataset.guidePlace || ''); return; }
    // 本日のイベントの開閉（遷移はしない）
    if ((e.target as HTMLElement).closest('[data-toggle-events]')) {
      eventsExpanded = !eventsExpanded;
      refresh();
      return;
    }
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-nav]');
    if (!target) return;
    const href = target.dataset.nav;
    if (href) location.href = href;
  });
}
