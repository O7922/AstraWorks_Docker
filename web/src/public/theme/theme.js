// =====================================================================
// AstraWorks 共通テーマ(ダークモード・色覚サポート)
//  ・全ページの <head> で <script src="/theme/theme.js"></script> と読み込む
//    (できるだけ上の方に置くと、ページ表示時のチラつきが少ない)
//  ・設定は設定画面と同じ localStorage "astra.settings.v1" に保存
//      theme: "light" | "dark" | "system"
//      cvd  : "off" | "protan" | "deutan" | "tritan"   (色覚サポート)
//  ・別タブ/別ページで設定を変えても自動で反映される
//  ・API/DB は使わない
// =====================================================================
(function () {
  "use strict";

  const KEY = "astra.settings.v1";
  const html = document.documentElement;
  const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  // ---------- 色覚サポート(ダルトナイズ補正) ----------
  // 見分けにくい色の差を、見分けやすい色の差に移して強調する色変換。
  // Machado(2009) のシミュレーション行列から計算した補正行列。
  const CVD_MATRIX = {
    protan: "1 0 0 0 0  0.4789 0.4769 0.0442 0 0  0.5973 -0.6887 1.0914 0 0  0 0 0 1 0",
    deutan: "1 0 0 0 0  0.1628 0.7250 0.1122 0 0  0.4547 -0.6454 1.1907 0 0  0 0 0 1 0",
    tritan: "0.7412 -0.4072 0.6660 0 0  0.0751 0.5852 0.3397 0 0  0 0 1 0 0  0 0 0 1 0",
  };

  // ---------- ダークモード用CSS ----------
  // Tailwind のクラス(ホーム・検索・イベント・時間割・設定)と 3Dマップの部品を上書きする
  const D = 'html[data-theme="dark"]';
  const CSS = `
  ${D}{color-scheme:dark}
  ${D} body{background:#1f1a2b!important;color:#e5e7eb}

  /* 背景 */
  ${D} .bg-white, ${D} .bg-card, ${D} .card{background-color:#2c2440!important}
  ${D} .bg-white\\/95{background-color:rgba(31,26,43,.95)!important}
  ${D} .bg-white\\/50{background-color:rgba(44,36,64,.5)!important}
  ${D} .bg-bg, ${D} .bg-brand-50{background-color:#1f1a2b!important}
  ${D} .bg-brand-100{background-color:#3b2d55!important}
  ${D} .bg-gray-200, ${D} .bg-gray-300{background-color:#4b4560!important}
  ${D} .hover\\:bg-brand-50:hover, ${D} .active\\:bg-brand-50:active,
  ${D} .hover\\:bg-gray-100:hover{background-color:#3b2d55!important}
  ${D} .pill{background-color:#3b2d55;color:#d6b6f8}

  /* 文字 */
  ${D} .text-gray-800, ${D} .text-gray-700{color:#e5e7eb!important}
  ${D} .text-gray-600, ${D} .text-gray-500{color:#b8b0c6!important}
  ${D} .text-gray-400{color:#8f86a0!important}
  ${D} .text-brand-700, ${D} .text-brand-600{color:#d6b6f8!important}
  ${D} .text-brand-500, ${D} .text-brand-400{color:#bc8df0!important}
  ${D} .text-red-500, ${D} .text-red-600{color:#ff8a8a!important}
  ${D} .text-blue-600{color:#8ab4f8!important}

  /* 枠線 */
  ${D} .border-gray-200, ${D} .border-gray-300,
  ${D} .border-brand-100\\/60, ${D} .border-brand-200, ${D} .card{border-color:#3b3350!important}

  /* 入力欄・ダイアログ */
  ${D} input, ${D} select, ${D} textarea{color:#e5e7eb}
  ${D} input.border-gray-300, ${D} input.border-gray-200, ${D} select, ${D} textarea{background-color:#241e33;border-color:#4b4560!important}
  ${D} input::placeholder, ${D} textarea::placeholder{color:#8f86a0}
  ${D} dialog{background:#2c2440;color:#e5e7eb}

  /* 3Dマップ(3Dmap.html) */
  ${D}{--surface:#2c2440;--ink:#e5e7eb;--sub:#b8b0c6;--line:#3b3350;--chip:#3b3350}
  ${D} #topBar{background:#3b2d55}
  ${D} #searchBar{background:#2c2440;border-color:#4b4560;color:#e5e7eb}
  ${D} #btnCompass, ${D} #btnGuideEnd, ${D} .routeField, ${D} #routeBar{background:#2c2440;color:#e5e7eb}
  ${D} #searchScreenHead{background:#241e33}
  ${D} .placeItem .pin{background:#3b3350}
  ${D} #guideRow svg{color:#e5e7eb}
  ${D} .rbText.from{color:#8ab4f8}

  /* はちナビくんの吹き出し */
  ${D} .hachi-bubble, ${D} .hachi-bubble::after{background:#2c2440;color:#e5e7eb}
  `;

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
  }
  function save(patch) {
    const s = Object.assign(read(), patch || {});
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 無視 */ }
    apply();
    return s;
  }

  function injectCss() {
    if (document.getElementById("astra-theme-css")) return;
    const st = document.createElement("style");
    st.id = "astra-theme-css";
    st.textContent = CSS;
    (document.head || html).appendChild(st);
  }

  function ensureFilters() {
    if (document.getElementById("astra-cvd-svg") || !document.body) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.id = "astra-cvd-svg";
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    svg.innerHTML = Object.entries(CVD_MATRIX).map(([k, m]) =>
      `<filter id="astra-cvd-${k}" color-interpolation-filters="sRGB">` +
      `<feColorMatrix type="matrix" values="${m}"/></filter>`).join("");
    document.body.appendChild(svg);
  }

  function apply() {
    const s = read();
    const theme = s.theme || "system";
    const dark = theme === "dark" || (theme === "system" && !!darkQuery && darkQuery.matches);
    html.dataset.theme = dark ? "dark" : "light";

    const cvd = CVD_MATRIX[s.cvd] ? s.cvd : "off";
    html.dataset.cvd = cvd;
    if (cvd === "off") {
      html.style.filter = "";
    } else {
      ensureFilters();
      html.style.filter = `url(#astra-cvd-${cvd})`;
    }
    window.dispatchEvent(new CustomEvent("astra:theme", { detail: { dark, theme, cvd } }));
  }

  injectCss();
  apply();
  if (!document.body) document.addEventListener("DOMContentLoaded", apply);

  // 他のタブ・ページ(iframe含む)で設定が変わったら反映
  window.addEventListener("storage", (e) => { if (e.key === KEY) apply(); });
  window.addEventListener("pageshow", apply);
  if (darkQuery) darkQuery.addEventListener?.("change", apply);

  window.AstraTheme = { read, save, apply };
})();
