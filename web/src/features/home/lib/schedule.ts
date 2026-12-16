// =====================================================================
// ホーム用: 時間割(astra.timetable.v1 / localStorage) と イベント(API /routes/events) を
// 読み込み、「次のスケジュール」「本日のイベント」を算出する
//  ・時間割は個人データなので端末保存、イベントはDB(全員で共有)
//  ・イベントは refreshEvents() で取得してメモリに保持し、各関数はそれを読む
// =====================================================================

export const API_BASE = 'https://astraworks.mydns.jp:3333';
export const TIMETABLE_KEY = 'astra.timetable.v1';

export interface StoredEvent {
  id: string;
  title: string;
  startAt: string; // datetime-local 形式 (YYYY-MM-DDTHH:mm)
  endAt: string;
  placeId: string | number | null;
  placeName: string | null;
}

export interface Period { start: string; end: string; } // "HH:mm"
export interface Cell { subject: string; room: string; placeId: string | number | null; }
export interface Timetable {
  periods: Period[];
  showSat: boolean;
  cells: Record<string, Cell>; // key: "<曜日 1=月..6=土>-<時限index 0始まり>"
}

export interface ScheduleItem {
  kind: 'class' | 'event';
  title: string;
  place: string;
  placeId: string | number | null;
  start: Date;
  end: Date;
  periodNo?: number;
}

export const DEFAULT_TIMETABLE: Timetable = {
  periods: [
    { start: '09:30', end: '11:00' },
    { start: '11:10', end: '12:40' },
    { start: '13:30', end: '15:00' },
    { start: '15:10', end: '16:40' },
  ],
  showSat: false,
  cells: {},
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// 最後にAPIから取得したイベント（終了から24時間以内のものだけサーバーが返す）
let eventCache: StoredEvent[] = [];

/** API からイベント一覧を取り直す。失敗したら前回の内容のまま false を返す */
export async function refreshEvents(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/routes/events`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const v: unknown = await res.json();
    if (Array.isArray(v)) eventCache = v as StoredEvent[];
    return true;
  } catch (err) {
    console.error('[home] events API error:', err);
    return false;
  }
}

export function loadEvents(): StoredEvent[] {
  return eventCache;
}

export function loadTimetable(): Timetable {
  const v = readJson<Partial<Timetable>>(TIMETABLE_KEY, {});
  return {
    periods: Array.isArray(v.periods) && v.periods.length ? v.periods : DEFAULT_TIMETABLE.periods,
    showSat: !!v.showSat,
    cells: v.cells && typeof v.cells === 'object' ? v.cells : {},
  };
}

function at(base: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(base);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
}

/** 今日から days 日分の授業を日時付きで展開 */
function expandClasses(tt: Timetable, now: Date, days = 7): ScheduleItem[] {
  const items: ScheduleItem[] = [];
  for (let off = 0; off < days; off++) {
    const day = new Date(now);
    day.setDate(now.getDate() + off);
    const dow = day.getDay(); // 0=日 1=月 ... 6=土
    if (dow === 0 || (dow === 6 && !tt.showSat)) continue;
    tt.periods.forEach((p, i) => {
      const c = tt.cells[`${dow}-${i}`];
      if (!c || !c.subject) return;
      items.push({
        kind: 'class',
        title: c.subject,
        place: c.room,
        placeId: c.placeId ?? null,
        start: at(day, p.start),
        end: at(day, p.end),
        periodNo: i + 1,
      });
    });
  }
  return items;
}

function eventItems(events: StoredEvent[]): ScheduleItem[] {
  return events
    .map((e): ScheduleItem => ({
      kind: 'event',
      title: e.title,
      place: e.placeName ?? '',
      placeId: e.placeId ?? null,
      start: new Date(e.startAt),
      end: new Date(e.endAt),
    }))
    .filter(e => !isNaN(e.start.getTime()) && !isNaN(e.end.getTime()));
}

/** 現在進行中 or 次に始まる予定（授業・イベント混在）。開始時刻が早いもの優先 */
export function getNextSchedule(now = new Date()): ScheduleItem | null {
  const all = [...expandClasses(loadTimetable(), now), ...eventItems(loadEvents())]
    .filter(it => it.end > now)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || (a.kind === 'class' ? -1 : 1));
  return all[0] ?? null;
}


/** 終了したイベントをホームに残しておく時間（1時間） */
export const ENDED_KEEP_MS = 60 * 60 * 1000;

/**
 * 今日に開催期間がかかっているイベント
 *  ・終了から1時間を過ぎたものは除外
 *  ・開催中/これから → 終了済み の順、それぞれ開始順
 */
export function getTodayEvents(now = new Date()): ScheduleItem[] {
  const s = new Date(now); s.setHours(0, 0, 0, 0);
  const e = new Date(s); e.setDate(s.getDate() + 1);
  const t = now.getTime();
  return eventItems(loadEvents())
    .filter(ev => ev.start < e && ev.end >= s)
    .filter(ev => ev.end.getTime() + ENDED_KEEP_MS > t)
    .sort((a, b) => {
      const ea = a.end.getTime() <= t ? 1 : 0;
      const eb = b.end.getTime() <= t ? 1 : 0;
      return ea - eb || a.start.getTime() - b.start.getTime();
    });
}

// ---------- 表示ヘルパ ----------
export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>
  )[c]);

export const hm = (d: Date): string => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/** 今日→"", 明日→"明日 ", それ以外→"10/9(金) " */
export function dayPrefix(d: Date, now = new Date()): string {
  const a = new Date(now); a.setHours(0, 0, 0, 0);
  const b = new Date(d); b.setHours(0, 0, 0, 0);
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  if (diff <= 0) return '';
  if (diff === 1) return '明日 ';
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]}) `;
}

export const MAP_NAV_PAGE = '../map/3Dmap.html';
export const navUrl = (placeId: string | number) =>
  `${MAP_NAV_PAGE}?to=${encodeURIComponent(String(placeId))}&mode=navigate`;
