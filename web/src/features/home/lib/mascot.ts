// =====================================================================
// ホーム画面のマスコット(はちナビくん)
//  ・本体は public/mascot/mascot.js(index.html で <script> 読み込み)
//  ・話す内容: 今の時刻 / 次のスケジュール / 本日のイベント
//  ・データは schedule.ts から読む(時間割は端末保存、イベントはAPIから取得済みのもの)
// =====================================================================
import { getNextSchedule, getTodayEvents, hm, dayPrefix, ScheduleItem } from './schedule';
import { goMap, MAP_MODE_GUIDE } from '../../../lib/mapNav';

interface MascotMessage {
  text: string;
  action?: { label: string; onClick: () => void };
}
interface MascotApi {
  setMessages(fn: () => MascotMessage[], intervalMs?: number): void;
  refresh(): void;
}
declare global {
  interface Window {
    HachiMascot?: { create(opts: { placement: 'home' | 'map' }): MascotApi };
  }
}

const SOON_MIN = 15; // 開始まで何分以内なら「もうすぐ」と言うか

function greeting(h: number): string {
  if (h < 5)  return 'こんばんは';
  if (h < 11) return 'おはよう';
  if (h < 18) return 'こんにちは';
  return 'こんばんは';
}

function routeAction(item: ScheduleItem): MascotMessage['action'] {
  if (item.placeId == null || item.placeId === '' || !item.place) return undefined;
  return { label: '▶ ここへ案内', onClick: () => goMap(MAP_MODE_GUIDE, item.place) };
}

function timeMessage(now: Date): MascotMessage {
  return { text: `${greeting(now.getHours())}！\n今は **${hm(now)}** だよ。` };
}

function scheduleMessage(now: Date): MascotMessage {
  const item = getNextSchedule(now);
  if (!item) {
    return { text: '次の予定はないよ。\n時間割を登録すると教えてあげるね！' };
  }
  const where = item.place ? `場所は **${item.place}** だよ。` : '';
  const label = item.kind === 'class' ? `${item.periodNo}限「${item.title}」` : `「${item.title}」`;

  if (item.start <= now) {
    const doing = item.kind === 'class' ? '授業中' : '開催中';
    return { text: `今は${label}の${doing}だよ。\n**${hm(item.end)}** までがんばろう！` };
  }

  const minutes = Math.ceil((item.start.getTime() - now.getTime()) / 60000);
  if (minutes <= SOON_MIN) {
    return {
      text: `もうすぐ${label}が始まるよ！\nあと **${minutes}分**。${where}`,
      action: routeAction(item),
    };
  }
  return {
    text: `次は **${dayPrefix(item.start, now)}${hm(item.start)}** から${label}だよ！\n${where}`,
    action: routeAction(item),
  };
}

function eventMessage(now: Date): MascotMessage | null {
  const active = getTodayEvents(now).filter(ev => ev.end > now);
  if (!active.length) return null;

  const ongoing = active.find(ev => ev.start <= now);
  if (ongoing) {
    const more = active.length > 1 ? `\nほかにも ${active.length - 1}件 あるよ。` : '';
    return { text: `イベント「${ongoing.title}」が開催中だよ！${more}`, action: routeAction(ongoing) };
  }
  const first = active[0];
  return {
    text: `今日のイベントは **${active.length}件**！\n次は ${hm(first.start)} から「${first.title}」だよ。`,
    action: routeAction(first),
  };
}

export function mountHomeMascot(): void {
  if (!window.HachiMascot) return; // スクリプト未読込でもホームは壊さない
  const mascot = window.HachiMascot.create({ placement: 'home' });

  mascot.setMessages(() => {
    const now = new Date();
    const msgs: MascotMessage[] = [scheduleMessage(now)];
    const ev = eventMessage(now);
    if (ev) msgs.push(ev);
    msgs.push(timeMessage(now));
    return msgs;
  }, 8000);

  // 時刻や「あと◯分」がずれないよう、表示中の話題を30秒ごとに作り直す
  setInterval(() => mascot.refresh(), 30_000);
  window.addEventListener('pageshow', () => mascot.refresh());
  window.addEventListener('storage', () => mascot.refresh());
}
