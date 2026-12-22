// 입찰 알림 현황 화면 (앱 [공고] 탭과 친구용 b.html이 같이 쓴다)
"use strict";
(function () {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const won = n => !num(n) ? "" : n >= 1e8 ? (n / 1e8).toFixed(2).replace(/\.?0+$/, "") + "억원" : Math.round(n / 1e4).toLocaleString() + "만원";
  // 나라장터 주소만 링크로 연결
  const safeUrl = u => /^https:\/\/([a-z0-9-]+\.)*g2b\.go\.kr(\/|$)/i.test(u || "") ? u : "https://www.g2b.go.kr";
  const DAY = 864e5;
  // 모든 시각은 한국 시간 그대로의 숫자(UTC 자리)로 다룬다 → 휴대폰 시간대와 상관없음
  const parse = s => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(s || ""));
    return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59))) : null;
  };
  const kstNow = () => new Date(Date.now() + 9 * 3600e3);
  const dayStart = d => Math.floor(d.getTime() / DAY) * DAY;

  const TABS = [
    ["all", "전체", "마감 전인 공고를 모두 모았어요. 사전규격과 최근 1주일 낙찰 결과도 함께 보여요. 마감된 공고는 자동으로 사라져요."],
    ["prespec", "사전규격", "정식 공고 전에 미리 공개된 사전규격이에요. 올라온 날부터 의견 마감일까지 보여요."],
    ["today", "오늘공고", "최근 24시간 안에 새로 알림 받은 입찰 공고예요. 24시간이 지나면 [전체]에만 남아요."],
    ["soon", "곧 마감", "마감이 3일 이내로 남은 공고예요. 제목 앞에 D-3 ~ D-day로 남은 날을 표시해요."],
    ["result", "낙찰", "낙찰 업체가 정해진 공고예요. 결과가 나온 뒤 1주일 동안 보여요."],
  ];
  const KIND = {
    bid: ["🆕 입찰공고", "#1a56db", "#e8f0fe"], prespec: ["📋 사전규격", "#0e7c3a", "#e6f4ea"],
    result: ["🏆 낙찰결과", "#7e3af2", "#f1ebfe"],
  };

  const CSS = `
  .bd-box { background:#f6f6f8; border-radius:12px; padding:10px 12px; margin:0 0 12px; }
  .bd-box b { font-size:13px; color:#1d1d1f; display:block; margin-bottom:6px; }
  .bd-rg { display:flex; flex-wrap:wrap; gap:6px 14px; }
  .bd-rg label { display:inline-flex; align-items:center; gap:5px; font-size:15px; font-weight:600; }
  .bd-rg input { width:18px; height:18px; accent-color:#E8414F; margin:0; }
  .bd-tabs { display:flex; flex-wrap:wrap; gap:6px; margin:0 0 10px; padding-bottom:2px; }
  .bd-tabs button { flex-shrink:0; border:1.5px solid #ececf0; background:#fff; border-radius:999px; padding:7px 12px; font:inherit; font-size:13px; font-weight:700; color:#6b6b72; }
  .bd-tabs button.on { border-color:#E8414F; color:#E8414F; background:#fff5f6; }
  .bd-desc { font-size:13px; color:#6b6b72; background:#fff8e6; border-radius:10px; padding:9px 12px; margin:0 0 6px; line-height:1.5; }
  .bd-item { padding:14px 0; border-top:1px solid #ececf0; }
  .bd-item:first-of-type { border-top:0; }
  .bd-badge { display:inline-block; font-size:12px; font-weight:700; padding:2px 8px; border-radius:6px; margin-right:4px; }
  .bd-rgn { color:#8e8e93; font-size:13px; }
  .bd-item a.t { display:block; color:#1d1d1f; font-weight:700; font-size:15px; text-decoration:none; margin:6px 0 4px; line-height:1.4; }
  .bd-dd { display:inline-block; background:#c81e1e; color:#fff; font-size:12px; font-weight:800; padding:1px 7px; border-radius:6px; margin-right:6px; vertical-align:1px; }
  .bd-dd.d0 { background:#7a0b0b; }
  .bd-meta { font-size:13px; color:#6b6b72; line-height:1.6; }
  .bd-win { font-size:13px; color:#7e3af2; font-weight:700; }
  .bd-item details { margin-top:6px; font-size:13px; }
  .bd-item summary { color:#7e3af2; font-weight:600; cursor:pointer; }
  .bd-rank { background:#f6f3ff; border-radius:10px; padding:6px 10px; margin-top:6px; }
  .bd-rank div { padding:5px 0; border-top:1px solid #e9e2fb; line-height:1.45; }
  .bd-rank div:first-child { border-top:0; font-weight:700; }
  .bd-empty { color:#8e8e93; font-size:14px; text-align:center; padding:24px 0; }`;

  function injectCss() {
    if (document.getElementById("bd-css")) return;
    const st = document.createElement("style");
    st.id = "bd-css"; st.textContent = CSS;
    document.head.appendChild(st);
  }

  // 알림 기록 → 공고별 하나로 정리
  function normalize(list) {
    const map = new Map();
    for (const x of Array.isArray(list) ? list : []) {
      if (!x || typeof x !== "object") continue;
      const kind = x.tag === "prespec" ? "prespec" : x.tag === "result" || x.result ? "result" : "bid";
      const regions = Array.isArray(x.regions) ? x.regions.map(String) : String(x.regions || "").split("/").filter(Boolean);
      const it = { ...x, kind, regions, sentAt: parse(x.sent), closeAt: parse(x.close) };
      const key = kind + ":" + (x.id || x.url || x.title);
      const prev = map.get(key);
      if (!prev) map.set(key, it);
      else if (kind === "bid") {  // 같은 공고(신규·마감임박 알림)는 처음 알림 시각으로
        if (it.sentAt && (!prev.sentAt || it.sentAt < prev.sentAt)) prev.sentAt = it.sentAt;
      } else if (kind === "result" && it.sentAt > prev.sentAt) map.set(key, it);
    }
    return [...map.values()];
  }

  function classify(items, now) {
    const t = now.getTime(), today = dayStart(now);
    const alive = x => x.closeAt ? x.closeAt.getTime() > t : (x.sentAt && t - x.sentAt.getTime() < 14 * DAY);
    const out = { all: [], prespec: [], today: [], soon: [], result: [] };
    for (const x of items) {
      if (x.kind === "result") {
        if (x.sentAt && t - x.sentAt.getTime() <= 7 * DAY) { out.result.push(x); out.all.push(x); }
        continue;
      }
      if (!alive(x)) continue;  // 마감된 공고는 바로 사라진다
      out.all.push(x);
      if (x.kind === "prespec") { out.prespec.push(x); continue; }
      if (x.sentAt && t - x.sentAt.getTime() <= DAY) out.today.push(x);
      if (x.closeAt) {
        x.dday = Math.round((dayStart(x.closeAt) - today) / DAY);
        if (x.dday <= 3) out.soon.push(x);
      }
    }
    const bySent = (a, b) => (b.sentAt || 0) - (a.sentAt || 0);
    for (const k of ["all", "prespec", "today", "result"]) out[k].sort(bySent);
    out.soon.sort((a, b) => a.closeAt - b.closeAt);
    return out;
  }

  function rankingHtml(r) {
    const list = Array.isArray(r && r.ranking) ? r.ranking : [];
    if (!list.length) return "";
    const row = x => {
      const sc = [];
      if (num(x.total_score)) sc.push(`종합 ${num(x.total_score)}점`);
      if (num(x.tech_score)) sc.push(`기술 ${num(x.tech_score)}`);
      if (num(x.price_score)) sc.push(`가격 ${num(x.price_score)}`);
      return `<div>${num(x.rank)}위 ${esc(x.name)} · ${esc(won(num(x.amount)) || "-")}${num(x.rate) ? ` · ${num(x.rate).toFixed(2)}%` : ""}
        ${sc.length ? `<br><small>${esc(sc.join(" · "))}</small>` : ""}${x.note ? ` <small>[${esc(x.note)}]</small>` : ""}</div>`;
    };
    return `<details><summary>참여 업체 순위 보기 (상위 ${list.length})</summary><div class="bd-rank">${list.map(row).join("")}</div></details>`;
  }

  function itemHtml(x, tab) {
    const [label, color, bg] = KIND[x.kind];
    const r = x.result || {};
    const dd = tab === "soon" && x.dday != null
      ? `<span class="bd-dd ${x.dday <= 0 ? "d0" : ""}">${x.dday <= 0 ? "D-day" : "D-" + x.dday}</span>` : "";
    const info = x.kind === "result"
      ? `<div class="bd-win">낙찰: ${esc(r.winner || "-")} · ${esc(won(num(r.win_amount)) || "금액 미공개")}${num(r.rate) ? ` (${num(r.rate).toFixed(1)}%)` : ""}${num(r.bidders) ? ` · 참여 ${Math.floor(num(r.bidders))}개사` : ""}</div>` + rankingHtml(r)
      : `<div class="bd-meta">${esc(won(num(x.amount)) || "금액 미공개")} · ${x.close_label === "개찰" && x.kind !== "prespec"
          ? `<b style="color:#7e3af2">마감일은 공고문 참조</b> · 개찰 ${esc(String(x.close || "-").slice(0, 16))}`
          : `<b style="color:#c81e1e">${x.kind === "prespec" ? "의견마감" : "마감"} ${esc(String(x.close || "-").slice(0, 16))}</b>`}</div>`;
    const sent = x.sentAt ? `${x.sentAt.getUTCMonth() + 1}/${x.sentAt.getUTCDate()} ${String(x.sentAt.getUTCHours()).padStart(2, "0")}:${String(x.sentAt.getUTCMinutes()).padStart(2, "0")}` : "";
    return `<div class="bd-item">
      <span class="bd-badge" style="color:${color};background:${bg}">${label}</span>
      <span class="bd-rgn">${esc(x.regions.join("/"))}</span>
      <a class="t" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener noreferrer">${dd}${esc(x.title)}</a>
      <div class="bd-meta">${esc(x.org || "")}</div>${info}
      ${sent ? `<div class="bd-meta" style="font-size:12px">알림 ${esc(sent)}</div>` : ""}
    </div>`;
  }

  // el: 그릴 곳, opts: { items, regions(검색 지역), storeKey, now }
  function render(el, opts) {
    injectCss();
    const ex = (opts.exclude || []).map(String).filter(Boolean);  // 제외 단어가 든 공고는 바로 숨긴다
    const items = normalize(opts.items).filter(x => !ex.some(w => String(x.title || "").includes(w)));
    const known = (opts.regions || []).filter(r => r && r !== "전국");
    for (const x of items) for (const r of x.regions) if (!known.includes(r)) known.push(r);
    const key = opts.storeKey || "nara_board";
    let off = [];
    try { off = JSON.parse(localStorage.getItem(key + "_off") || "[]"); } catch { off = []; }
    let tab = sessionStorage.getItem(key + "_tab") || "all";
    if (!TABS.some(t => t[0] === tab)) tab = "all";

    const draw = () => {
      const now = opts.now ? parse(opts.now) : kstNow();
      const on = r => !off.includes(r);
      const visible = items.filter(x => !x.regions.length || x.regions.some(on));
      const groups = classify(visible, now);
      const cur = TABS.find(t => t[0] === tab);
      const list = groups[tab];
      el.innerHTML = `
        ${known.length ? `<div class="bd-box"><b>지역</b><div class="bd-rg">${known.map(r =>
          `<label><input type="checkbox" data-r="${esc(r)}" ${on(r) ? "checked" : ""}>${esc(r)}</label>`).join("")}</div></div>` : ""}
        <div class="bd-tabs">${TABS.map(([k, name]) =>
          `<button data-t="${k}" class="${k === tab ? "on" : ""}">${name} ${groups[k].length}</button>`).join("")}</div>
        <p class="bd-desc">${esc(cur[2])}</p>
        ${list.length ? list.map(x => itemHtml(x, tab)).join("") : `<div class="bd-empty">지금 이 탭에 해당하는 공고가 없어요</div>`}`;
      el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => {
        tab = b.dataset.t; sessionStorage.setItem(key + "_tab", tab); draw();
      });
      el.querySelectorAll("[data-r]").forEach(c => c.onchange = () => {
        const r = c.dataset.r;
        off = c.checked ? off.filter(x => x !== r) : [...off, r];
        localStorage.setItem(key + "_off", JSON.stringify(off));
        draw();
      });
    };
    draw();
  }

  window.NaraBoard = { render, normalize, classify };
})();
