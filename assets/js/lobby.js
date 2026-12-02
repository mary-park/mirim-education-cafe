// 로비: 칠판 메뉴판, 용도별 원목 선반(넘치면 아래에 한 칸 더), 최근 소식
renderHeader("lobby");
renderFooter();
renderLog(document.getElementById("news"), 2);

(async () => {
  const shelf = document.getElementById("shelf");
  const menu = document.getElementById("menu");
  try {
    const { floors, apps } = await loadCafeData();

    // 칠판 메뉴판: 가장 최근에 개봉한 앱 + 상태별 개수
    const count = (s) => apps.filter((a) => a.status === s).length;
    const latest = apps
      .filter((a) => a.status === "open")
      .sort((a, b) => String(b.released).localeCompare(String(a.released)))[0];
    menu.innerHTML = `
      <div class="chalk-row"><span>신작 개봉</span>${
        latest ? `<a href="rulebook.html?id=${encodeURIComponent(latest.id)}">${escapeHtml(latest.name)}</a>` : "<b>준비 중</b>"
      }</div>
      <div class="chalk-row"><span>개봉 완료</span><b>${count("open")}</b></div>
      <div class="chalk-row"><span>개발 중</span><b>${count("brewing")}</b></div>
      <div class="chalk-row"><span>개봉 예정</span><b>${count("sealed")}</b></div>
      <div class="chalk-row"><span>확장팩 제안</span><a href="suggest.html">언제나 환영</a></div>`;

    // 선반마다 박스 + '곧 입고' 자리 + 소품. 한 줄에 다 안 들어가면 아래에 선반을 한 칸 더 놓음
    const groups = floors
      .sort((a, b) => a.floor - b.floor)
      .map((floor, i) => ({ floor, i, items: apps.filter((a) => a.floor === floor.id) }));

    let BOX_W = 142; const GAP = 16, PROPS_W = 190;
    const perRow = () => {
      const w = shelf.clientWidth - 2 * 18 - 2 * 10 - 2 * 10; // 선반 안쪽 여백
      return Math.max(1, Math.floor((w + GAP) / (BOX_W + GAP)));
    };
    const draw = () => {
      const n = perRow();
      shelf.innerHTML = groups
        .map(({ floor, i, items }) => {
          const cells = items.map((a, j) => boxHtml(a, j + i));
          cells.push(slotHtml(i)); // 마지막에 '곧 입고' 자리
          const rows = [];
          for (let k = 0; k < cells.length; k += n) rows.push(cells.slice(k, k + n));
          const last = rows[rows.length - 1];
          const roomForProps = (n - last.length) * (BOX_W + GAP) >= PROPS_W;
          const label = floor.shelf || `${floor.name} 선반`;
          return `
          <section class="floor" aria-label="${escapeHtml(label)}">
            <div class="floor-label">${floor.icon ? `<span class="floor-icon" aria-hidden="true">${floor.icon}</span>` : ""}<b>${escapeHtml(label)}</b><span class="floor-count">${items.length}개</span></div>
            ${rows
              .map(
                (r, k) => `
            <div class="shelf-row${k ? " shelf-row--more" : ""}">
              <div class="floor-items">${r.join("")}${k === rows.length - 1 && roomForProps ? propsHtml(i) : ""}</div>
              <div class="plank"></div>
            </div>`
              )
              .join("")}
          </section>`;
        })
        .join("");
    };
    draw();
    // 화면 크기에 따라 박스 폭이 달라지므로 실제 폭을 재서 한 번 더 맞춤
    const real = shelf.querySelector(".box");
    if (real && Math.abs(real.offsetWidth - BOX_W) > 2) { BOX_W = real.offsetWidth; draw(); }
    let lastN = perRow(), t;
    window.addEventListener("resize", () => {
      clearTimeout(t);
      t = setTimeout(() => { if (perRow() !== lastN) { lastN = perRow(); draw(); } }, 150);
    });
  } catch (e) {
    showError(shelf, "선반을 불러오지 못했어요. 잠시 후 다시 들러 주세요.");
    console.error(e);
  }
})();
