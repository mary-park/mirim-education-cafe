/* 에듀케이션 카페 · 공통 문제 라이브러리 (EduQSet)
 *
 * 모든 수업 게임(골든벨·월척 낚시·선물 상자·주사위 여행·홈런! 퀴즈 베이스볼)이 같은 문제 표 형식을 씁니다.
 * 형식 설명: shared/qset/README.md
 *
 *   표준 열 순서:  문제 | 정답 | 보기1 | 보기2 | 보기3 | 보기4 | 그림 주소 | 힌트
 *   - 객관식: 보기1~4를 쓰고, 정답 칸에는 정답 보기 번호(1~4)나 정답 보기 글자
 *   - 주관식: 보기 칸을 비우고 정답 칸에 짧은 답
 *
 * 이 파일이 하는 일
 *   1) 붙여넣은 표(엑셀·구글 시트 탭 구분, AI가 준 마크다운 표, '오답1~3' 열 이름 등)를
 *      표준 열 순서의 탭 구분 표로 바꿉니다.  EduQSet.normalize(text)
 *   2) 게임 화면의 붙여넣기 칸 위에 'AI 요청문 복사' 단추를 달고,
 *      붙여넣는 순간 표를 표준 형식으로 바꿔 넣습니다.          EduQSet.mount(textarea)
 *   3) AI에게 보낼 요청문을 만듭니다.                          EduQSet.aiPrompt(options)
 *
 * 저장 위치(브라우저): localStorage 'eduCafe.goldenbell.sets.v1' (모든 게임이 같이 읽는 '내 세트')
 */
(function () {
  "use strict";

  var LIB_KEY = "eduCafe.goldenbell.sets.v1";
  var COLS = ["문제", "정답", "보기1", "보기2", "보기3", "보기4", "그림 주소", "힌트"];

  /* ---------- 1. 표 읽기 ---------- */

  // 탭 구분(엑셀·구글 시트). 따옴표로 감싼 셀 안 줄바꿈을 한 셀로 처리
  function parseTsv(text) {
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"' && cell === "") q = true;
      else if (c === "\t") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    row.push(cell); rows.push(row);
    return rows;
  }

  // 마크다운 표 (| a | b |), 구분 줄(|---|---|)은 버림
  function parseMarkdown(text) {
    return text.split("\n").filter(function (l) { return l.trim().indexOf("|") >= 0; }).map(function (l) {
      var t = l.trim();
      if (t[0] === "|") t = t.slice(1);
      if (t[t.length - 1] === "|") t = t.slice(0, -1);
      return t.split("|").map(function (c) { return c.replace(/\\\|/g, "|").replace(/\*\*/g, "").trim(); });
    }).filter(function (r) { return !r.every(function (c) { return /^:?-{2,}:?$/.test(c) || c === ""; }); });
  }

  // 쉼표(CSV)
  function parseCsv(text) {
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"' && cell === "") q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    row.push(cell); rows.push(row);
    return rows;
  }

  function looksMarkdown(text) {
    var lines = text.split("\n").filter(function (l) { return l.trim(); });
    var piped = lines.filter(function (l) { return /^\s*\|.*\|\s*$/.test(l); }).length;
    return piped >= 2 && piped >= lines.length * 0.6;
  }

  function readRows(text) {
    text = String(text || "").replace(/\r\n?/g, "\n").replace(/ /g, " ");
    var rows;
    if (looksMarkdown(text)) rows = parseMarkdown(text);
    else if (text.indexOf("\t") >= 0) rows = parseTsv(text);
    else if (/ \| /.test(text)) rows = text.split("\n").map(function (l) { return l.split(" | "); });
    else if (/ \/ /.test(text) && text.indexOf(",") < 0) rows = text.split("\n").map(function (l) { var i = l.indexOf(" / "); return i < 0 ? [l] : [l.slice(0, i), l.slice(i + 3)]; });
    else if (text.indexOf(",") >= 0 && text.split("\n").filter(function (l) { return l.trim(); }).every(function (l) { return l.indexOf(",") >= 0; })) rows = parseCsv(text);
    else rows = parseTsv(text);
    return rows.map(function (r) { return r.map(function (c) { return String(c == null ? "" : c).trim(); }); })
      .filter(function (r) { return r.some(Boolean); });
  }

  /* ---------- 2. 열 이름 맞추기 ---------- */

  // 머리글 낱말 → 열 종류
  function colKind(name) {
    var n = String(name || "").replace(/\s+/g, "").toLowerCase();
    if (!n) return null;
    if (/^(번호|no\.?|#|순번)$/.test(n)) return "skip";
    if (/^(문제|질문|문항|question|q)$/.test(n) || /^문제\d*$/.test(n)) return "q";
    if (/^(정답|답|정답번호|answer|a)$/.test(n)) return "a";
    var m = n.match(/^(?:보기|선택지|선지|choice|option)([1-4①②③④])$/);
    if (m) return "ch" + ("1234".indexOf(m[1]) + 1 || "①②③④".indexOf(m[1]) + 1);
    m = n.match(/^(?:오답|wrong|w)([1-3])$/);
    if (m) return "w" + m[1];
    if (/^(오답)$/.test(n)) return "w1";
    if (/^(그림|그림주소|이미지|이미지주소|image|img|사진)$/.test(n)) return "img";
    if (/^(힌트|hint|실마리)$/.test(n)) return "hint";
    if (/^(해설|설명|풀이|explanation)$/.test(n)) return "exp";
    return null;
  }

  function detectHeader(row) {
    var kinds = row.map(colKind);
    var hasQ = kinds.indexOf("q") >= 0, hasA = kinds.indexOf("a") >= 0;
    if (hasQ && hasA) return kinds;
    // '문제(질문) | 정답(답)'처럼 이름이 조금 다른 머리글: 표준 순서로 읽음
    var h = String(row[0] || "") + String(row[1] || "");
    if (/문제|질문|question/i.test(h) && /정답|답|answer/i.test(h)) return ["q", "a", "ch1", "ch2", "ch3", "ch4", "img", "hint"];
    return null;
  }

  /* ---------- 3. 표준 문항으로 바꾸기 ---------- */

  // 한 줄 → {q, a, ch[], ci, img, hint, exp}
  function rowToItem(r, kinds) {
    var o = { q: "", a: "", ch: [], w: [], img: "", hint: "", exp: "" };
    if (kinds) {
      r.forEach(function (v, i) {
        var k = kinds[i]; if (!k || k === "skip" || !v) return;
        if (k === "q") o.q = v; else if (k === "a") o.a = v;
        else if (k[0] === "c" && k[1] === "h") o.ch[+k.slice(2) - 1] = v;
        else if (k[0] === "w") o.w.push(v);
        else o[k] = v;
      });
    } else {
      // 머리글이 없으면 표준 순서로 읽음
      o.q = r[0] || ""; o.a = r[1] || "";
      for (var i = 0; i < 4; i++) o.ch[i] = r[2 + i] || "";
      o.img = r[6] || ""; o.hint = r[7] || "";
      // 3열짜리 '문제 | 정답 | 그림 주소'
      if (r.length === 3 && /^https?:\/\//i.test(r[2])) { o.ch = []; o.img = r[2]; }
    }
    o.ch = (o.ch || []).map(function (c) { return c || ""; });
    while (o.ch.length && !o.ch[o.ch.length - 1]) o.ch.pop();
    // '문제 | 정답 | 그림 주소' 세 칸짜리: 보기1 자리에 그림 주소만 있으면 그림으로
    if (o.ch.length === 1 && /^https?:\/\//i.test(o.ch[0]) && !o.img) { o.img = o.ch[0]; o.ch = []; }

    // '오답' 열로 온 객관식 → 보기 4개로 (정답 자리는 고루 섞음)
    if (!o.ch.length && o.w.length && o.a) {
      var opts = o.w.slice(0, 3);
      var pos = Math.floor(Math.random() * (opts.length + 1));
      opts.splice(pos, 0, o.a);
      o.ch = opts; o.ci = pos;
    } else if (o.ch.length) {
      var m = String(o.a).match(/^\s*([1-4①②③④])\s*(번)?\s*$/);
      if (m) o.ci = ("1234".indexOf(m[1]) + 1 || "①②③④".indexOf(m[1]) + 1) - 1;
      else o.ci = o.ch.indexOf(o.a);
      if (o.ci >= 0 && o.ch[o.ci]) o.a = o.ch[o.ci];
    }
    if (o.img && !/^https?:\/\//i.test(o.img)) o.img = "";
    return o;
  }

  // 붙여넣은 글 → {items, header, problems[]}
  function parse(text) {
    var rows = readRows(text), kinds = rows.length ? detectHeader(rows[0]) : null;
    var body = kinds ? rows.slice(1) : rows;
    var problems = [], items = [];
    body.forEach(function (r, i) {
      var it = rowToItem(r, kinds), n = i + 1;
      if (!it.q && !it.img) return;
      if (!it.a) problems.push(n + "번: 정답이 비어 있어요");
      else if (it.ch.length && (it.ci == null || it.ci < 0)) problems.push(n + "번: 정답을 보기에서 찾지 못했어요");
      else if (it.ch.length && it.ch.length < 2) problems.push(n + "번: 보기가 하나뿐이에요");
      items.push(it);
    });
    return { items: items, header: !!kinds, problems: problems };
  }

  function cleanCell(v) { return String(v == null ? "" : v).replace(/[\t\n]+/g, " ").trim(); }

  // 문항 → 표준 열 순서의 한 줄
  function itemToRow(it) {
    var objective = it.ch && it.ch.length && it.ci != null && it.ci >= 0;
    return [
      it.q,
      objective ? String(it.ci + 1) : it.a,
      it.ch[0] || "", it.ch[1] || "", it.ch[2] || "", it.ch[3] || "",
      it.img || "", it.hint || ""
    ].map(cleanCell);
  }

  // 붙여넣은 글 → 게임들이 읽는 표준 탭 구분 표 (머리글 없음)
  function normalize(text) {
    var p = parse(text);
    var tsv = p.items.map(function (it) {
      var r = itemToRow(it);
      while (r.length > 2 && !r[r.length - 1]) r.pop();
      return r.join("\t");
    }).join("\n");
    return { tsv: tsv, count: p.items.length, header: p.header, problems: p.problems, items: p.items };
  }

  // 붙여넣기 칸에 넣었을 때 바꿀 필요가 있는지 (표준 탭 표면 그대로 둠)
  function needsNormalize(text) {
    text = String(text || "").replace(/\r\n?/g, "\n");
    if (looksMarkdown(text)) return true;
    if (text.indexOf("\t") < 0) return /[,|]/.test(text);   // 쉼표·세로막대 표는 탭 표로 바꿔 넣음
    var rows = readRows(text);
    if (!rows.length) return false;
    var kinds = detectHeader(rows[0]);
    if (!kinds) return false;
    var std = ["q", "a", "ch1", "ch2", "ch3", "ch4", "img", "hint"];
    return kinds.some(function (k, i) { return k && k !== std[i]; }) || kinds.indexOf("hint") >= 0;
  }

  /* ---------- 4. AI 요청문 ---------- */

  var TYPES = {
    mix: "객관식과 주관식을 섞어서 (객관식이 약 70%)",
    choice: "모두 4지선다 객관식으로",
    short: "모두 짧은 답을 쓰는 주관식으로"
  };

  function aiPrompt(o) {
    o = o || {};
    var topic = (o.topic || "").trim() || "[주제를 쓰세요. 예: 4학년 과학 '물의 상태 변화']";
    var grade = o.grade || "초등학교 3~4학년";
    var count = o.count || 20;
    var type = TYPES[o.type] ? o.type : "mix";
    var lines = [
      topic + " 내용으로 " + grade + " 학생이 풀 수업 복습 퀴즈 " + count + "문제를 만들어 줘.",
      "문제 유형: " + TYPES[type] + ".",
      "",
      "아래 열 순서의 표 하나로만 답하고, 표 앞뒤에 다른 말은 쓰지 마.",
      "| 문제 | 정답 | 보기1 | 보기2 | 보기3 | 보기4 | 그림 주소 | 힌트 |",
      "",
      "규칙",
      type !== "short" ? "- 객관식: 보기1~4에 선택지 4개를 쓰고, 정답 칸에는 정답 보기의 번호(1~4)만 써. 정답 번호는 1~4에 고루 섞어." : null,
      type !== "choice" ? "- 주관식: 보기1~4 칸은 비우고, 정답 칸에 한두 단어로 된 짧은 답을 써." : null,
      "- 오답 보기는 그럴듯하지만 분명히 틀린 것으로 써.",
      "- 문제는 40자 안팎으로 짧게, 한 문제에 정답은 하나만 나오게 써.",
      "- " + grade + " 학생이 아는 낱말로 쓰고, 교과서 내용과 다른 사실은 쓰지 마.",
      "- 그림 주소 칸은 비워 둬.",
      "- 힌트는 정답의 초성이나 짧은 실마리로 써. (없으면 비워도 돼)",
      "- 학생 이름 같은 개인정보는 넣지 마."
    ];
    if (o.extra && o.extra.trim()) lines.push("- " + o.extra.trim());
    lines.push("", "※ 자료(교과서 사진·학습지 PDF)를 같이 올렸다면 그 내용 안에서만 문제를 내 줘.");
    return lines.filter(function (l) { return l !== null; }).join("\n");
  }

  /* ---------- 5. 저장된 '내 세트' 읽기 ---------- */

  function listSets() {
    try { var v = JSON.parse(localStorage.getItem(LIB_KEY) || "[]"); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }

  /* ---------- 6. 화면: 붙여넣기 칸에 도구 달기 ---------- */

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  var CSS = "" +
    ".eq-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0 6px;font-family:inherit}" +
    ".eq-tools button{font:inherit;font-size:13px;font-weight:700;border:2px solid #4a2c18;background:#fff6dc;color:#4a2c18;border-radius:8px;padding:5px 10px;cursor:pointer}" +
    ".eq-tools button:hover{background:#ffe9a8}" +
    ".eq-tools .eq-note{font-size:12px;color:#6b5444}" +
    ".eq-msg{font-size:12.5px;margin:4px 0 0;padding:6px 9px;border-radius:6px;background:#eef7ee;color:#1f4d2b}" +
    ".eq-msg.warn{background:#fff3e0;color:#7a3d00}" +
    ".eq-back{position:fixed;inset:0;background:rgba(20,14,10,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".eq-dlg{background:#fbf7ef;color:#2b1d12;border-radius:14px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:20px 22px;box-shadow:0 12px 40px rgba(0,0,0,.35);font-family:inherit;text-align:left}" +
    ".eq-dlg h3{margin:0 0 4px;font-size:19px}" +
    ".eq-dlg p{margin:4px 0 12px;font-size:13.5px;line-height:1.55;color:#5a4636}" +
    ".eq-dlg label{display:block;font-size:13px;font-weight:700;margin:10px 0 4px}" +
    ".eq-dlg input,.eq-dlg select{font:inherit;font-size:14px;width:100%;box-sizing:border-box;padding:7px 9px;border:2px solid #d8c7ad;border-radius:8px;background:#fff;color:#2b1d12}" +
    ".eq-dlg .eq-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}" +
    ".eq-dlg pre{white-space:pre-wrap;font-size:12px;line-height:1.5;background:#fff;border:1px dashed #c9b493;border-radius:8px;padding:10px;max-height:190px;overflow:auto;margin:12px 0 0}" +
    ".eq-dlg .eq-row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}" +
    ".eq-dlg .eq-row button{font:inherit;font-size:14px;font-weight:700;border-radius:9px;padding:8px 14px;cursor:pointer;border:2px solid #4a2c18;background:#fff;color:#4a2c18}" +
    ".eq-dlg .eq-row .eq-main{background:#4a2c18;color:#fff}" +
    ".eq-dlg ol{margin:6px 0 0 18px;padding:0;font-size:13px;line-height:1.6;color:#5a4636}";

  function injectCss() {
    if (document.getElementById("eq-css")) return;
    var st = document.createElement("style"); st.id = "eq-css"; st.textContent = CSS;
    document.head.appendChild(st);
  }

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html != null) e.innerHTML = html;
    return e;
  }

  var PREF_KEY = "eduCafe.qset.aiPrompt.v1";

  function openAiDialog() {
    injectCss();
    var pref = {}; try { pref = JSON.parse(localStorage.getItem(PREF_KEY) || "{}") || {}; } catch (e) {}
    var back = el("div", { "class": "eq-back", role: "dialog", "aria-modal": "true", "aria-label": "AI 요청문 만들기" });
    var dlg = el("div", { "class": "eq-dlg" },
      "<h3>🤖 AI에게 문제 만들어 달라고 하기</h3>" +
      "<p>주제를 적고 <b>요청문 복사</b>를 누른 뒤 ChatGPT·Gemini·Claude에 붙여넣어요. AI가 만든 <b>표를 통째로 복사</b>해서 붙여넣기 칸에 넣으면 바로 들어가요.</p>" +
      "<label for='eq-topic'>주제</label><input id='eq-topic' placeholder=\"예: 4학년 과학 '물의 상태 변화'\">" +
      "<div class='eq-grid'>" +
      "<div><label for='eq-grade'>학년</label><select id='eq-grade'>" +
      ["초등학교 1~2학년", "초등학교 3~4학년", "초등학교 5~6학년", "중학생"].map(function (g) { return "<option>" + g + "</option>"; }).join("") +
      "</select></div>" +
      "<div><label for='eq-count'>문제 수</label><select id='eq-count'>" + [10, 15, 20, 30, 40].map(function (n) { return "<option>" + n + "</option>"; }).join("") + "</select></div>" +
      "<div><label for='eq-type'>유형</label><select id='eq-type'><option value='mix'>섞어서</option><option value='choice'>객관식만</option><option value='short'>주관식만</option></select></div>" +
      "</div>" +
      "<label for='eq-extra'>더 바라는 점 (선택)</label><input id='eq-extra' placeholder='예: 교과서 2단원 내용만, 쉬운 문제부터'>" +
      "<pre id='eq-preview' aria-label='요청문 미리보기'></pre>" +
      "<ol><li>교과서 사진이나 학습지가 있으면 AI에 같이 올려요. (없어도 돼요)</li><li>AI가 만든 문제는 <b>꼭 한 번 확인</b>한 뒤 써요.</li></ol>" +
      "<div class='eq-row'><button type='button' id='eq-close'>닫기</button><button type='button' class='eq-main' id='eq-copy'>📋 요청문 복사</button></div>");
    back.appendChild(dlg); document.body.appendChild(back);
    var $ = function (id) { return dlg.querySelector("#" + id); };
    $("eq-topic").value = pref.topic || "";
    $("eq-grade").value = pref.grade || "초등학교 3~4학년";
    $("eq-count").value = String(pref.count || 20);
    if (pref.type) $("eq-type").value = pref.type;
    $("eq-extra").value = pref.extra || "";
    function opts() { return { topic: $("eq-topic").value, grade: $("eq-grade").value, count: +$("eq-count").value, type: $("eq-type").value, extra: $("eq-extra").value }; }
    function update() { $("eq-preview").textContent = aiPrompt(opts()); }
    ["eq-topic", "eq-grade", "eq-count", "eq-type", "eq-extra"].forEach(function (id) { $(id).addEventListener("input", update); $(id).addEventListener("change", update); });
    update();
    function close() { document.removeEventListener("keydown", onKey); back.remove(); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    $("eq-close").addEventListener("click", close);
    $("eq-copy").addEventListener("click", function () {
      var o = opts(); try { localStorage.setItem(PREF_KEY, JSON.stringify(o)); } catch (e) {}
      copyText(aiPrompt(o)).then(function (ok) {
        $("eq-copy").textContent = ok ? "✓ 복사했어요" : "복사 실패 — 미리보기를 직접 복사해 주세요";
        setTimeout(function () { $("eq-copy").textContent = "📋 요청문 복사"; }, 2200);
      });
    });
    setTimeout(function () { $("eq-topic").focus(); }, 30);
  }

  function showMsg(box, text, warn) {
    box.className = "eq-msg" + (warn ? " warn" : "");
    box.textContent = text; box.hidden = false;
    clearTimeout(box._t); box._t = setTimeout(function () { box.hidden = true; }, 9000);
  }

  // 붙여넣기 칸(textarea) 위에 도구를 달고, 붙여넣는 순간 표준 형식으로 바꿔 넣음
  function mount(textarea, options) {
    if (!textarea || textarea._eqMounted) return;
    textarea._eqMounted = true;
    options = options || {};
    injectCss();
    var bar = el("div", { "class": "eq-tools" });
    var aiBtn = el("button", { type: "button", title: "ChatGPT·Gemini 등에 붙여넣을 요청문을 복사해요" }, "🤖 AI 요청문 복사");
    var fmtBtn = el("button", { type: "button", title: "표준 표 형식을 복사해요 (엑셀·구글 시트에 붙여넣기)" }, "📑 표 머리글 복사");
    var note = el("span", { "class": "eq-note" }, "AI가 준 표도 그대로 붙여넣으면 돼요");
    bar.appendChild(aiBtn); bar.appendChild(fmtBtn);
    if (options.template || textarea.hasAttribute("data-eq-template")) {
      var tplBtn = el("button", { type: "button", title: "엑셀 양식 파일(.xlsx)을 받아요" }, "📄 양식 받기");
      tplBtn.addEventListener("click", function () { downloadTemplate().then(function (r) { showMsg(msg, TEMPLATE_MSG[r], r === "fail"); }); });
      bar.appendChild(tplBtn);
    }
    bar.appendChild(note);
    var msg = el("div", { "class": "eq-msg", "aria-live": "polite" }); msg.hidden = true;
    textarea.parentNode.insertBefore(bar, textarea);
    textarea.parentNode.insertBefore(msg, textarea.nextSibling);
    aiBtn.addEventListener("click", openAiDialog);
    fmtBtn.addEventListener("click", function () {
      copyText(TEMPLATE_ROWS.slice(0, 3).map(function (r) { return r.join("\t"); }).join("\n")).then(function (ok) {
        showMsg(msg, ok ? "머리글과 예시 2줄을 복사했어요. 엑셀·구글 시트 A1 칸에 붙여넣고 이어서 쓰세요." : "복사하지 못했어요.", !ok);
      });
    });
    textarea.addEventListener("paste", function (e) {
      var text = (e.clipboardData || window.clipboardData) && (e.clipboardData || window.clipboardData).getData("text");
      if (!text || !needsNormalize(text)) return;
      var n = normalize(text);
      if (!n.count) return;
      e.preventDefault();
      var s = textarea.selectionStart, t = textarea.selectionEnd, v = textarea.value;
      var ins = n.tsv;
      if (s > 0 && v[s - 1] !== "\n") ins = "\n" + ins;
      textarea.value = v.slice(0, s) + ins + v.slice(t);
      textarea.selectionStart = textarea.selectionEnd = s + ins.length;
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      showMsg(msg, "표를 우리 형식으로 바꿔 넣었어요 · " + n.count + "문제" + (n.problems.length ? " · 확인 필요: " + n.problems.slice(0, 3).join(", ") + (n.problems.length > 3 ? " 외 " + (n.problems.length - 3) + "개" : "") : ""), n.problems.length > 0);
      if (typeof options.onNormalized === "function") options.onNormalized(n);
    });
  }

  /* ---------- 게임용: 표 → 게임 문항 (다섯 게임이 같이 씀) ---------- */

  // 붙여넣은 글 → 줄 배열 (탭·마크다운·' | '·' / '·쉼표 표)
  function parseTable(text) { return readRows(text); }

  // 줄 배열(붙여넣기 또는 엑셀 파일) → { items:[{q,a,ch?,ci?,img?,hint?}], header, bad, noAns }
  //  - bad: 객관식인데 정답을 보기에서 찾지 못해 ①로 정한 개수
  //  - opts.requireAnswer: 정답이 빈 줄은 버림
  function rowsToItems(rows, opts) {
    opts = opts || {};
    rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return c == null ? "" : String(c).trim(); }); })
      .filter(function (r) { return r.some(Boolean); });
    var kinds = rows.length ? detectHeader(rows[0]) : null;
    var bad = 0, items = [];
    (kinds ? rows.slice(1) : rows).forEach(function (r) {
      var it = rowToItem(r, kinds), o = { q: it.q, a: it.a };
      if (it.ch.length) {
        o.ch = [0, 1, 2, 3].map(function (i) { return it.ch[i] || ""; });
        o.ci = it.ci;
        if (o.ci == null || o.ci < 0 || !o.ch[o.ci]) { o.ci = 0; bad++; }
        o.a = o.ch[o.ci];
      }
      if (it.img) o.img = it.img;
      if (it.hint) o.hint = it.hint;
      if (!(o.q || o.img)) return;
      if (opts.requireAnswer && !o.a) return;
      items.push(o);
    });
    return { items: items, header: !!kinds, bad: bad, noAns: items.filter(function (x) { return !x.a; }).length };
  }

  /* ---------- 양식 받기 · 엑셀용 복사 (다섯 게임 같은 양식) ---------- */

  var TEMPLATE_ROWS = [
    COLS.slice(),
    ["우리나라의 수도는?", "서울", "", "", "", "", "", "ㅅㅇ"],
    ["다음 중 곤충이 아닌 것은?", "3", "개미", "나비", "거미", "메뚜기", "", "다리가 8개"],
    ["그림 속 동물의 이름은?", "판다", "", "", "", "", "https://예시-그림-주소.png", ""]
  ];
  var COL_WIDTHS = [40, 12, 12, 12, 12, 12, 30, 16];
  var XLSX_SRC = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
  var xlsxP = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return xlsxP || (xlsxP = new Promise(function (res, rej) {
      var sc = document.createElement("script"); sc.src = XLSX_SRC;
      sc.onload = function () { res(window.XLSX); };
      sc.onerror = function () { xlsxP = null; rej(new Error("load")); };
      document.head.appendChild(sc);
    }));
  }

  // 양식 파일(.xlsx) 내려받기. 못 받으면 표를 복사.  → "file" | "copied" | "fail"
  function downloadTemplate(fileName) {
    fileName = fileName || "에듀케이션카페_문제양식.xlsx";
    return loadXlsx().then(function (X) {
      var wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet(TEMPLATE_ROWS);
      ws["!cols"] = COL_WIDTHS.map(function (w) { return { wch: w }; });
      X.utils.book_append_sheet(wb, ws, "문제");
      X.writeFile(wb, fileName);
      return "file";
    }).catch(function () {
      return copyText(TEMPLATE_ROWS.map(function (r) { return r.join("\t"); }).join("\n")).then(function (ok) { return ok ? "copied" : "fail"; });
    });
  }
  var TEMPLATE_MSG = {
    file: "양식을 받았어요. 시트를 여러 개 만들면 세트도 여러 개로 들어가요",
    copied: "양식을 내려받지 못해 표를 복사했어요. 엑셀 A1 칸에 붙여넣으세요",
    fail: "양식을 받지 못했어요"
  };

  // 엑셀에 붙일 칸 값 (탭·줄바꿈·따옴표가 있으면 따옴표로 감쌈)
  function tsvCell(v) {
    v = v == null ? "" : String(v);
    return /[\t\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  // 게임 문항 [{q,a,ch?,ci?,img?,hint?}] → 머리글 포함 표준 탭 표 (그림 파일로 넣은 data: 그림은 빼고)
  function itemsToTsv(items) {
    var body = (items || []).filter(function (x) { return x && (x.q || x.img); }).map(function (x) {
      // 다른 모양의 문항도 받기: {opts:[…]} (게임 안 형식), {w:[오답…]} (베이스볼·옛 형식)
      if (!Array.isArray(x.ch) && Array.isArray(x.opts) && x.opts.length) x = Object.assign({}, x, { ch: x.opts.slice(0, 4), ci: x.opts.indexOf(x.a) });
      else if (!Array.isArray(x.ch) && Array.isArray(x.w) && x.w.filter(Boolean).length) {
        // 정답 자리는 문제 글자로 정해 늘 같은 곳에 둠 (복사할 때마다 바뀌지 않게, 모두 ①이 되지 않게)
        var wr = x.w.filter(Boolean).slice(0, 3), h = 0, qs = String(x.q || "");
        for (var k = 0; k < qs.length; k++) h = (h * 31 + qs.charCodeAt(k)) >>> 0;
        var pos = h % (wr.length + 1); wr.splice(pos, 0, x.a);
        x = Object.assign({}, x, { ch: wr, ci: pos });
      }
      var mc = Array.isArray(x.ch) && x.ch.some(Boolean) && x.ci != null && x.ci >= 0;
      var ch = mc ? x.ch : ["", "", "", ""];
      var img = x.img && !/^data:/i.test(x.img) ? x.img : "";
      return [x.q || "", mc ? String(x.ci + 1) : (x.a || ""), ch[0] || "", ch[1] || "", ch[2] || "", ch[3] || "", img, x.hint || ""].map(tsvCell).join("\t");
    });
    return [COLS.join("\t")].concat(body).join("\n");
  }
  function copyItems(items) { return copyText(itemsToTsv(items)); }

  window.EduQSet = {
    LIB_KEY: LIB_KEY, COLUMNS: COLS,
    readRows: readRows, parseTable: parseTable, rowsToItems: rowsToItems, parse: parse, normalize: normalize, needsNormalize: needsNormalize,
    itemToRow: itemToRow, aiPrompt: aiPrompt, openAiDialog: openAiDialog, mount: mount, listSets: listSets,
    copyText: copyText, loadXlsx: loadXlsx,
    TEMPLATE_ROWS: TEMPLATE_ROWS, downloadTemplate: downloadTemplate, TEMPLATE_MSG: TEMPLATE_MSG,
    itemsToTsv: itemsToTsv, copyItems: copyItems
  };

  // data-eq-mount 속성이 붙은 textarea는 자동으로 도구를 단다
  function autoMount() {
    Array.prototype.forEach.call(document.querySelectorAll("textarea[data-eq-mount]"), function (t) { mount(t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount); else autoMount();
})();
