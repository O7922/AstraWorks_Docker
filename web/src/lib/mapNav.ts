// =====================================================================
// 3Dマップへの受け渡し（遷移前.html と同じ仕様）
//  ・sessionStorage に map_mode / map_place を入れてから 3Dmap.html へ遷移
//      map_mode : 0 = 検索モード（その場所へ移動）/ 1 = 道案内モード
//      map_place: 施設名（places.name）
//  ・3Dmap.html 側は読み込み完了後に1回だけ読み、読んだら消す
// =====================================================================

export const API_BASE = 'https://astraworks.mydns.jp:3333';
export const MAP_PAGE = '/features/map/3Dmap.html';

export const MAP_MODE_SEARCH = 0;
export const MAP_MODE_GUIDE = 1;

export function goMap(mode: number, placeName: string): void {
  const name = (placeName || '').trim();
  if (!name) return;
  try {
    sessionStorage.setItem('map_mode', String(mode));
    sessionStorage.setItem('map_place', name);
  } catch {
    alert('sessionStorageが使えないため遷移できません');
    return;
  }
  location.href = MAP_PAGE;
}

export interface Place { id: number; name: string; }

/** /routes/places を名前の部分一致で検索（複数キーワードはOR） */
export async function fetchPlaces(keywords: string[]): Promise<Place[]> {
  const params = new URLSearchParams();
  keywords.filter(Boolean).forEach(k => params.append('name', k));
  const qs = params.toString();
  const res = await fetch(`${API_BASE}/routes/places${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
