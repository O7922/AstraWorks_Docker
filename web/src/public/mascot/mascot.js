// =====================================================================
// はちナビくん マスコット(吹き出しで案内するキャラクター)
//  ・普通の <script src="/mascot/mascot.js"> で読み込む(ビルド不要)
//  ・ホーム(TS) と 3Dmap.html の両方から window.HachiMascot.create() で使う
//  ・API/DB は使わない(音声ON/OFF・最小化は localStorage に保存)
//
//  使い方:
//    const m = HachiMascot.create({ placement: "home" | "map" });
//    m.setMessages(() => [{ text: "今は14:30だよ！" }, ...], 7000); // 順番に表示
//    m.say("あと120mだよ！", { pin: true, speak: true });         // 割り込み表示
//    m.release();                                                 // 順番表示に戻る
// =====================================================================
(function () {
  "use strict";

  const IMG_SRC = "/mascot/hachi.png";
  const VOICE_KEY = "astra.mascot.voice";      // "1" = 音声ON
  const COLLAPSE_KEY = "astra.mascot.collapsed"; // "1" = 吹き出しを閉じている
  const POS_KEY = "astra.mascot.pos.";          // + placement。ドラッグした位置(画面比率)

  // ---- 声の設定(上から順に、見つかった声を使う。名前の一部でOK) ----
  const VOICE_PREFER = ["Nanami", "Haruka", "Ayumi", "Kyoko"];
  const VOICE_PITCH = 1.3;   // 高さ 0〜2(高いほど子どもっぽい)
  const VOICE_RATE  = 1.05;  // 速さ 0.1〜10

  const CSS = `
  .hachi-mascot{position:fixed;z-index:60;display:flex;align-items:flex-end;gap:6px;
    pointer-events:none;font-family:"Hiragino Sans","Noto Sans JP",system-ui,sans-serif}
  .hachi-mascot>*{pointer-events:auto}
  .hachi-mascot[data-placement="home"]{right:10px;bottom:calc(68px + env(safe-area-inset-bottom))}
  .hachi-mascot[data-placement="map"]{left:10px;bottom:16px;z-index:125;transition:bottom .2s ease}
  .hachi-mascot[data-side="left"]{flex-direction:row-reverse}
  .hachi-mascot.dragging{transition:none}
  .hachi-mascot.dragging .hachi-img{animation:none;transform:scale(1.1);cursor:grabbing}
  body.guiding .hachi-mascot[data-placement="map"]{bottom:calc(var(--sheet-h,150px) + 10px)}

  .hachi-img{width:72px;height:72px;flex:none;cursor:grab;user-select:none;-webkit-user-drag:none;touch-action:none;
    filter:drop-shadow(0 3px 6px rgba(0,0,0,.25));animation:hachi-bob 2.6s ease-in-out infinite}
  .hachi-mascot[data-placement="map"] .hachi-img{width:68px;height:68px}
  .hachi-img.hop{animation:hachi-hop .45s ease-out, hachi-bob 2.6s ease-in-out .45s infinite}

  .hachi-bubble{position:relative;box-sizing:border-box;margin-bottom:34px;padding:9px 12px 8px;border-radius:16px;
    background:#fff;color:#202124;font-size:13px;line-height:1.5;font-weight:500;
    box-shadow:0 3px 12px rgba(0,0,0,.18);border:2px solid #f5c518;
    max-width:min(260px, calc(100vw - 110px));min-width:120px;transform-origin:bottom right}
  .hachi-mascot[data-side="left"] .hachi-bubble{transform-origin:bottom left}
  .hachi-mascot[data-placement="map"] .hachi-bubble{
    max-width:min(240px, calc(100vw - 170px))}
  .hachi-bubble::after{content:"";position:absolute;bottom:12px;width:12px;height:12px;background:#fff;
    border:2px solid #f5c518;border-top:none;border-left:none}
  .hachi-mascot[data-side="right"] .hachi-bubble::after{right:-8px;transform:rotate(-45deg)}
  .hachi-mascot[data-side="left"] .hachi-bubble::after{left:-8px;transform:rotate(135deg)}
  .hachi-bubble.pop{animation:hachi-pop .25s ease-out}
  .hachi-mascot.collapsed .hachi-bubble{display:none}

  .hachi-text{display:block;white-space:pre-line;word-break:break-word}
  .hachi-text b{color:#d48a00}
  .hachi-foot{display:flex;align-items:center;gap:6px;margin-top:4px}
  .hachi-action{border:none;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;
    background:#a06be0;color:#fff;cursor:pointer}
  .hachi-action:active{background:#7a4cc4}
  .hachi-icon{margin-left:auto;border:none;background:none;padding:0 2px;font-size:13px;
    cursor:pointer;opacity:.6;line-height:1}
  .hachi-icon+.hachi-icon{margin-left:0}
  .hachi-icon:hover{opacity:1}

  @keyframes hachi-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
  @keyframes hachi-hop{0%{transform:translateY(0) scale(1)}40%{transform:translateY(-12px) scale(1.06)}
    100%{transform:translateY(0) scale(1)}}
  @keyframes hachi-pop{0%{transform:scale(.85);opacity:.3}100%{transform:scale(1);opacity:1}}
  @media (prefers-reduced-motion:reduce){.hachi-img,.hachi-img.hop,.hachi-bubble.pop{animation:none}}
  `;

  function injectCss() {
    if (document.getElementById("hachi-mascot-css")) return;
    const s = document.createElement("style");
    s.id = "hachi-mascot-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // **強調** だけ <b> にする簡易マークアップ
  const fmt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

  const readFlag = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
  const writeFlag = (k, v) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* 無視 */ } };

  // ---------- 音声読み上げ ----------
  let jaVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const ja = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.startsWith("ja"));
    jaVoice = VOICE_PREFER.map((n) => ja.find((v) => v.name.includes(n))).find(Boolean) || ja[0] || null;
  }
  if ("speechSynthesis" in window) {
    pickVoice();
    speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
  }
  function speakNow(text) {
    if (!("speechSynthesis" in window) || !text) return;
    const u = new SpeechSynthesisUtterance(String(text).replace(/\*\*/g, ""));
    u.lang = "ja-JP";
    if (jaVoice) u.voice = jaVoice;
    u.rate = VOICE_RATE;
    u.pitch = VOICE_PITCH;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function create(opts) {
    const o = Object.assign({ placement: "home", parent: document.body }, opts || {});
    injectCss();

    const root = document.createElement("div");
    root.className = "hachi-mascot";
    root.dataset.placement = o.placement;
    const defaultSide = o.placement === "map" ? "left" : "right";
    root.dataset.side = defaultSide;
    root.innerHTML = `
      <div class="hachi-bubble" role="status" aria-live="polite">
        <span class="hachi-text"></span>
        <div class="hachi-foot">
          <button type="button" class="hachi-action" hidden></button>
          <button type="button" class="hachi-icon" data-act="voice" title="音声読み上げ"></button>
          <button type="button" class="hachi-icon" data-act="close" title="吹き出しを閉じる"><svg viewBox="0 0 24 24" width="14px" height="14px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-0.2em;flex:none"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg></button>
        </div>
      </div>
      <img class="hachi-img" src="${IMG_SRC}" alt="はちナビくん" draggable="false">`;
    o.parent.appendChild(root);

    const bubble = root.querySelector(".hachi-bubble");
    const textEl = root.querySelector(".hachi-text");
    const actionBtn = root.querySelector(".hachi-action");
    const voiceBtn = root.querySelector('[data-act="voice"]');
    const img = root.querySelector(".hachi-img");

    let voiceOn = readFlag(VOICE_KEY);
    let source = () => [];   // 順番表示用のメッセージ生成関数
    let list = [];
    let idx = -1;
    let rotateMs = 7000;
    let timer = null;
    let pinned = false;      // 経路案内などで固定表示中
    let current = null;
    let currentAction = null;

    const renderVoice = () => {
      voiceBtn.innerHTML = voiceOn ? '<svg viewBox="0 0 24 24" width="14px" height="14px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-0.2em;flex:none"><polygon points="4 9 8 9 13 5 13 19 8 15 4 15"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>' : '<svg viewBox="0 0 24 24" width="14px" height="14px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-0.2em;flex:none"><polygon points="4 9 8 9 13 5 13 19 8 15 4 15"/><line x1="17" y1="9" x2="23" y2="15"/><line x1="23" y1="9" x2="17" y2="15"/></svg>';
      voiceBtn.title = voiceOn ? "読み上げ:ON" : "読み上げ:OFF";
      voiceBtn.hidden = !("speechSynthesis" in window);
    };
    renderVoice();
    if (readFlag(COLLAPSE_KEY)) root.classList.add("collapsed");

    function show(msg, animate) {
      current = msg;
      textEl.innerHTML = fmt(msg.text);
      currentAction = msg.action || null;
      actionBtn.hidden = !currentAction;
      actionBtn.textContent = currentAction ? currentAction.label : "";
      if (animate) {
        bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
        img.classList.remove("hop"); void img.offsetWidth; img.classList.add("hop");
      }
    }

    function next(animate = true) {
      list = (source() || []).filter((m) => m && m.text);
      if (!list.length) return;
      idx = (idx + 1) % list.length;
      show(list[idx], animate);
    }

    function startRotation() {
      clearInterval(timer);
      timer = setInterval(() => { if (!pinned && !document.hidden) next(true); }, rotateMs);
    }

    const api = {
      /** 順番に表示するメッセージ(関数なら毎回作り直す) */
      setMessages(fnOrArray, intervalMs) {
        source = typeof fnOrArray === "function" ? fnOrArray : () => fnOrArray;
        if (intervalMs) rotateMs = intervalMs;
        idx = -1;
        if (!pinned) next(false);
        startRotation();
      },
      /** 今の順番のメッセージを作り直して表示(時刻更新など) */
      refresh() {
        if (pinned) return;
        list = (source() || []).filter((m) => m && m.text);
        if (!list.length) return;
        if (idx < 0 || idx >= list.length) idx = 0;
        show(list[idx], false);
      },
      /** 割り込みで話す。pin:true なら release() まで固定 */
      say(text, sayOpts) {
        const so = sayOpts || {};
        if (so.pin) pinned = true;
        show({ text, action: so.action }, so.animate !== false);
        if (so.speak && voiceOn) speakNow(text);
      },
      release() {
        if (!pinned) return;
        pinned = false;
        idx = -1;
        next(true);
        startRotation();
      },
      get voiceOn() { return voiceOn; },
      get pinned() { return pinned; },
      el: root,
      destroy() { clearInterval(timer); root.remove(); },
    };

    // キャラをタップ: 閉じていれば開く / 開いていれば次の話題(案内中は読み上げ直し)
    img.addEventListener("click", () => {
      if (justDragged) { justDragged = false; return; }
      if (root.classList.contains("collapsed")) {
        root.classList.remove("collapsed");
        writeFlag(COLLAPSE_KEY, false);
        return;
      }
      if (pinned) {
        img.classList.remove("hop"); void img.offsetWidth; img.classList.add("hop");
        if (voiceOn && current) speakNow(current.text);
      } else {
        next(true);
        startRotation(); // タップ直後にすぐ切り替わらないようにする
      }
    });
    actionBtn.addEventListener("click", () => { if (currentAction) currentAction.onClick(); });
    voiceBtn.addEventListener("click", () => {
      voiceOn = !voiceOn;
      writeFlag(VOICE_KEY, voiceOn);
      renderVoice();
      if (voiceOn && current) speakNow(current.text);
      else if ("speechSynthesis" in window) speechSynthesis.cancel();
    });
    root.querySelector('[data-act="close"]').addEventListener("click", () => {
      root.classList.add("collapsed");
      writeFlag(COLLAPSE_KEY, true);
    });

    // ================= ドラッグで移動 =================
    //  ・ハチ本体をドラッグすると移動、指を離した位置を保存(ページごと)
    //  ・画面の右半分なら吹き出しは左側、左半分なら右側に出る
    //  ・ダブルクリック(ダブルタップ)で元の位置に戻す
    const posKey = POS_KEY + o.placement;
    let justDragged = false;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(posKey) || "null"); } catch { saved = null; }

    function applyPos(rx, ry) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const w = img.offsetWidth || 72, h = img.offsetHeight || 72;
      const x = Math.min(Math.max(rx * vw, 0), vw - w);
      const y = Math.min(Math.max(ry * vh, 50), vh - h);   // 上は吹き出し分あける
      const side = x + w / 2 > vw / 2 ? "right" : "left";
      root.dataset.side = side;
      root.style.bottom = `${vh - (y + h)}px`;
      if (side === "right") { root.style.right = `${vw - (x + w)}px`; root.style.left = "auto"; }
      else                  { root.style.left = `${x}px`;             root.style.right = "auto"; }
    }
    function resetPos() {
      saved = null;
      try { localStorage.removeItem(posKey); } catch { /* 無視 */ }
      root.style.left = root.style.right = root.style.bottom = "";
      root.dataset.side = defaultSide;
    }
    if (saved) applyPos(saved.x, saved.y);
    window.addEventListener("resize", () => { if (saved) applyPos(saved.x, saved.y); });

    let drag = null;
    img.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const r = img.getBoundingClientRect();
      drag = { sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, moved: false };
      img.setPointerCapture(e.pointerId);
    });
    img.addEventListener("pointermove", (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return; // 小さい動きはタップ扱い
      drag.moved = true;
      root.classList.add("dragging");
      applyPos((e.clientX - drag.ox) / window.innerWidth, (e.clientY - drag.oy) / window.innerHeight);
    });
    const endDrag = (e) => {
      if (!drag) return;
      if (drag.moved) {
        const r = img.getBoundingClientRect();
        saved = { x: r.left / window.innerWidth, y: r.top / window.innerHeight };
        try { localStorage.setItem(posKey, JSON.stringify(saved)); } catch { /* 無視 */ }
        justDragged = true;
        setTimeout(() => { justDragged = false; }, 300);
      }
      root.classList.remove("dragging");
      try { img.releasePointerCapture(e.pointerId); } catch { /* 無視 */ }
      drag = null;
    };
    img.addEventListener("pointerup", endDrag);
    img.addEventListener("pointercancel", endDrag);
    img.addEventListener("dblclick", () => {
      if (!saved) return;
      resetPos();
      if (!pinned) api.say("元の場所にもどったよ！");
    });
    api.resetPosition = resetPos;

    return api;
  }

  window.HachiMascot = { create };
})();
