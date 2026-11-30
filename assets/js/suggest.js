// 확장팩 제안함: 구글 폼(formResponse)으로 전송
renderHeader("suggest");
renderFooter();

(() => {
  const form = document.getElementById("proposal-form");
  const status = document.getElementById("form-status");
  const btn = document.getElementById("submit-btn");
  const cfg = window.CAFE_CONFIG.googleForm;
  const ready = Boolean(cfg.action && cfg.fields.title && cfg.fields.problem);
  const LAST_KEY = "cafe-last-proposal";

  // 다른 페이지에서 ?title=…&hint=… 으로 넘어오면 제목을 채우고 안내 문구를 바꿈 (예: 골든벨 퀴즈 문제 요청함)
  const pre = new URLSearchParams(location.search);
  const titleEl = document.getElementById("f-title");
  const problemEl = document.getElementById("f-problem");
  if (pre.get("title") && !titleEl.value) titleEl.value = pre.get("title").slice(0, 60);
  if (pre.get("hint")) problemEl.placeholder = pre.get("hint").slice(0, 200);

  if (!ready) {
    status.textContent = "제안함은 개점 준비 중이에요. 곧 문을 열게요!";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const title = (data.get("title") || "").trim();
    const problem = (data.get("problem") || "").trim();

    if (data.get("website")) return; // 스팸 방지용 숨은 칸
    if (!ready) {
      status.textContent = "제안함은 개점 준비 중이에요. 곧 문을 열게요!";
      return;
    }
    if (title.length < 2 || problem.length < 10) {
      status.textContent = "제목(2자 이상)과 불편한 점(10자 이상)을 적어 주세요.";
      return;
    }
    try {
      const last = Number(localStorage.getItem(LAST_KEY) || 0);
      if (Date.now() - last < 60 * 1000) {
        status.textContent = "제안서가 방금 도착했어요. 1분 뒤에 다시 보내 주세요.";
        return;
      }
    } catch (_) { /* 저장소를 못 쓰는 환경이면 건너뜀 */ }

    const body = new URLSearchParams();
    body.append(cfg.fields.title, title);
    body.append(cfg.fields.problem, problem);
    if (cfg.fields.audience && data.get("audience")) body.append(cfg.fields.audience, data.get("audience"));
    if (cfg.fields.nickname && data.get("nickname")) body.append(cfg.fields.nickname, data.get("nickname").trim());

    btn.disabled = true;
    status.textContent = "제안서를 보내는 중이에요…";
    try {
      // 구글 폼은 응답 내용을 돌려주지 않으므로(no-cors) 요청이 나가면 성공으로 봅니다.
      await fetch(cfg.action, { method: "POST", mode: "no-cors", body });
      try { localStorage.setItem(LAST_KEY, String(Date.now())); } catch (_) {}
      form.reset();
      status.textContent = "제안서가 카페에 도착했어요. 고맙습니다!";
    } catch (err) {
      status.textContent = "전송하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
      console.error(err);
    } finally {
      btn.disabled = false;
    }
  });
})();

// 채택된 제안 목록: config.js의 adoptedCsvUrl(웹에 게시한 CSV)이 있을 때만 표시
// CSV 첫 줄 열 이름: 제목, 내용, 대상, 상태  (상태 예: 검토 중 / 개발 중 / 개봉 완료)
(async () => {
  const url = window.CAFE_CONFIG.adoptedCsvUrl;
  if (!url) return;
  const section = document.getElementById("adopted-section");
  const list = document.getElementById("adopted");
  try {
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error("CSV를 불러오지 못했어요");
    const rows = parseCsv(await res.text()).filter((r) => r["제목"]);
    if (!rows.length) return;
    list.innerHTML = rows
      .map(
        (r) => `
        <li class="adopted-item">
          <div class="adopted-top">
            <h3>${escapeHtml(r["제목"])}</h3>
            ${r["상태"] ? `<span class="pill">${escapeHtml(r["상태"])}</span>` : ""}
          </div>
          ${r["내용"] ? `<p>${escapeHtml(r["내용"])}</p>` : ""}
          ${r["대상"] ? `<p class="adopted-for">추천 대상 · ${escapeHtml(r["대상"])}</p>` : ""}
        </li>`
      )
      .join("");
    section.hidden = false;
  } catch (e) {
    console.error(e);
  }
})();
