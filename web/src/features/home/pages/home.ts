import { ScheduleCard }  from '../components/ScheduleCard';
import { EventCard }     from '../components/EventCard';
import { SearchBar }     from '../components/SearchBar';
import { CategoryRow }   from '../components/CategoryRow';
import { MapPreview }    from '../components/MapPreview';
import { BottomNav }     from '../components/BottomNav';
import { getNextSchedule, getTodayEvents, refreshEvents } from '../lib/schedule';
import { mountHomeMascot } from '../lib/mascot';

export function renderHome(root: HTMLElement): void {
  root.innerHTML = `
    <main class="mx-auto max-w-md md:max-w-2xl lg:max-w-4xl px-4 pt-4 pb-44 space-y-3">
      <div id="schedule-slot"></div>
      <div id="event-slot"></div>
      ${SearchBar()}
      ${CategoryRow([
        { label: 'レストラン', icon: '🍴' },
        { label: 'トイレ',      icon: '🚻' },
        { label: 'バス',        icon: '🚌' },
        { label: '図書館',      icon: '📚' },
      ])}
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

  // クリック委譲: data-nav 属性を持つ要素のクリックを遷移に変換
  root.addEventListener('click', (e) => {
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
