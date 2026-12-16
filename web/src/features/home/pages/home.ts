import { ScheduleCard }  from '../components/ScheduleCard';
import { EventCard }     from '../components/EventCard';
import { SearchBar }     from '../components/SearchBar';
import { CategoryRow, type CategoryItem } from '../components/CategoryRow';
import { MapPreview }    from '../components/MapPreview';
import { BottomNav }     from '../components/BottomNav';
import { getNextSchedule, getTodayEvents, refreshEvents } from '../lib/schedule';
import { mountHomeMascot } from '../lib/mascot';
import { fetchPlaces, goMap, MAP_MODE_GUIDE } from '../../../lib/mapNav';

// 真ん中のカテゴリボタン。keywords は施設名(places.name)の部分一致で探す語
// 施設名の付け方に合わせて増やしてください
const CATEGORIES: CategoryItem[] = [
  { label: 'レストラン', icon: '🍴', keywords: ['レストラン', '食堂', 'カフェ', 'フーズフー', 'FOODS', 'FUU'] },
  // バス停は行き先ごとに分ける。施設名に「八王子行」「みなみ野行」が入っているものにピンを立てる
  // （「八王子みなみ野行」には「八王子行」という並びが含まれないので、混ざらない）
  { label: 'バス停(八王子行)',         icon: '🚌', keywords: ['八王子行'] },
  { label: 'バス停(八王子みなみ野行)', icon: '🚌', keywords: ['みなみ野行'] },
  { label: '図書館',     icon: '📚', keywords: ['図書館'] },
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
      { label: 'ホーム',   icon: '🏠', active: true,  href: '../home/index.html' },
      { label: 'マップ',   icon: '🗺',  active: false, href: '../map/3Dmap.html' },
      { label: 'イベント', icon: '📅', active: false, href: '../event/event.html' },
      { label: '設定',     icon: '⚙️', active: false, href: '../settings/settings.html' },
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

  // ---------- カテゴリ → 3Dマップ(iframe)にピンを立てる ----------
  const categorySlot = root.querySelector<HTMLElement>('#category-slot')!;
  const categoryMsg  = root.querySelector<HTMLElement>('#category-msg')!;
  const mapFrame = () => root.querySelector<HTMLIFrameElement>('iframe');
  let activeCategory: string | null = null;
  let lastPins: { type: 'astra:pins'; label: string; names: string[] } | null = null;
  let reqNo = 0;

  const sendPins = () => {
    const win = mapFrame()?.contentWindow;
    if (win) win.postMessage(lastPins ?? { type: 'astra:pins', label: '', names: [] }, location.origin);
  };
  // マップ側の準備ができたら、選択中のカテゴリを送り直す
  window.addEventListener('message', (e) => {
    if (e.origin === location.origin && e.data?.type === 'astra:map-ready') sendPins();
  });
  const setMsg = (text: string) => {
    categoryMsg.textContent = text;
    categoryMsg.classList.toggle('hidden', !text);
  };

  async function selectCategory(label: string) {
    const no = ++reqNo;
    if (activeCategory === label) {          // もう一度押したら解除
      activeCategory = null; lastPins = null;
      categorySlot.innerHTML = CategoryRow(CATEGORIES);
      setMsg(''); sendPins();
      return;
    }
    const cat = CATEGORIES.find(c => c.label === label);
    if (!cat) return;
    activeCategory = label;
    categorySlot.innerHTML = CategoryRow(CATEGORIES, label);
    setMsg(`${label}を探しています…`);
    mapFrame()?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try {
      const places = await fetchPlaces(cat.keywords);
      if (no !== reqNo) return;               // 連打したときは最後の1回だけ反映
      const names = [...new Set(places.map(p => (p.name || '').trim()).filter(Boolean))];
      lastPins = { type: 'astra:pins', label, names };
      setMsg(names.length ? `${label}：${names.length}件をマップに表示しています` : `${label}は登録されていません`);
      sendPins();
    } catch (err) {
      if (no !== reqNo) return;
      console.error('[home] places API error:', err);
      setMsg('施設データを取得できませんでした。通信状態を確認してください');
    }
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
