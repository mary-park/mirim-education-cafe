# 에듀케이션 카페

교실과 일상을 위해 만든 웹앱을 보드게임 카페 선반에 진열하고, 하나씩 "개봉"하며 공개하는 포트폴리오 사이트입니다.

## 페이지 구성

| 파일 | 메뉴 이름 | 역할 |
|---|---|---|
| `index.html` | 로비 | 층별 선반(1층 수업용 · 2층 업무용 · 3층 생활·게임), 개봉 현황 |
| `collection.html` | 컬렉션 | 전체 앱 카드 목록, 층별 필터 |
| `rulebook.html?id=앱아이디` | 룰북 | 앱 상세 소개, 플레이하기 버튼 |
| `log.html` | 플레이 로그 | 개봉·업데이트 기록 (로비에는 최근 3개) |
| `suggest.html` | 확장팩 제안함 | 방문자 아이디어 제안서 (구글 폼으로 전송), 채택된 제안 목록 |
| `owner.html` | 카페 사장님 | 개발자 소개 (`data/owner.json`에서 수정) |
| `404.html` | - | 없는 주소로 들어왔을 때 |

## 새 앱을 공개하는 방법

`data/apps.json`의 `apps`에 한 묶음을 추가하거나 수정합니다.

```json
{
  "id": "dawon",
  "name": "다원",
  "floor": "life",
  "status": "open",
  "color": "#2B2522",
  "accent": "#F2B33D",
  "cover": "assets/img/apps/dawon-cover.webp",
  "boxLine": "선반 박스에 들어갈 아주 짧은 문구",
  "teaser": "룰북 표지에 들어갈 한 줄 소개",
  "summary": "룰북에 들어갈 자세한 소개",
  "audience": "누가 쓰나요 (예: 초등 3~6학년)",
  "time": "사용 시간 (예: 10분)",
  "difficulty": 2,
  "tech": ["React", "Node.js"],
  "url": "https://앱-주소",
  "screenshots": [{ "src": "assets/img/apps/dawon-1.png", "alt": "첫 화면" }],
  "released": "2026-12-01"
}
```

- `floor`: `class`(1층 수업용) · `work`(2층 업무용) · `life`(3층 생활·게임)
- `cover`에 세로형(3:4) 그림을 넣으면 선반 박스·컬렉션 카드·룰북 표지에 박스 그림으로 나옵니다.
- `color`는 박스 바탕색, `accent`는 박스 윗면 띠와 상태 글자 색입니다. 개봉 후 30일 동안은 박스에 NEW가 붙습니다.
- `status`: `sealed`(개봉 예정) → `brewing`(개발 중) → `open`(개봉 완료)
- 층을 늘리려면 `floors`에 항목을 추가합니다.
- 룰북에 버튼을 더 달려면 `"links": [{ "label": "사용 설명서", "url": "https://..." }]`를 추가합니다.

## 준비 중인 앱을 사장님만 테스트하기

- `status`를 `brewing`으로 두고 `"testUrl": "games/goldenbell/"`처럼 테스트 주소를 넣습니다. 방문자에게는 '개발 중' 박스로만 보이고 플레이 버튼이 없습니다.
- 내 브라우저에서 `owner.html?owner=on`을 한 번 열면 **사장님 모드**가 켜집니다. 카페 사장님 페이지에 '사장님 테스트 선반'이, 룰북에 '사장님 테스트하기' 버튼이 생깁니다. 끄려면 `owner.html?owner=off`.
- GitHub Pages는 공개 호스팅이라 진짜 비밀번호 잠금은 아닙니다. 주소를 아는 사람은 열 수 있으니, 보안이 필요한 내용은 넣지 마세요. (게임 페이지에는 검색 제외 표시 `noindex`를 넣었습니다.)
- 공개할 때는 `status`를 `open`으로 바꾸고 `"url": "games/goldenbell/"`, `released` 날짜를 넣습니다.

## 교실 게임 도구

| 폴더 | 이름 | 설명 |
|---|---|---|
| `games/goldenbell/` | 골든벨 퀴즈 | 문제 세트 편집기(엑셀 파일 열기·붙여넣기·객관식·그림·공유 링크), 샘플 서랍(`games/goldenbell/samples.js`, 창체·계기교육 22세트, 대표 그림 `games/goldenbell/img/아이디.webp` — 그림이 없으면 `emoji`로 표시) + 카드 뒤집기 팀 퀴즈(2~6팀, 보상 카드, 효과음) |
| `games/dice/` | 주사위 퀴즈 여행 | 주사위로 보드판을 한 바퀴 도는 팀 대항 퀴즈. 테마 8종(크리스마스·할로윈·설날·추석·여름·겨울·봄 소풍·우주) × 난이도 3종(16·20·28칸, 어려움은 사다리·미끄럼틀). 정답 시 보상 카드 3장 중 1장 선택. 테마별 예시 세트 + 골든벨 샘플·내 세트(같은 저장 키) 사용, 엑셀 열기·양식 받기·붙여넣기(골든벨과 같은 열 순서) |
| `games/baseball/` | 홈런! 퀴즈 베이스볼 | 문제를 맞히면 수비 땐 투수(9칸 + 구종), 공격 땐 타자(공이 올 칸 예측)가 되는 팀 대항 퀴즈. Three.js 셀 셰이딩 3D 경기장·2등신 선수·중계 카메라·만화 효과, Web Audio 효과음(관중 함성 합성)·음량 조절. 예시 세트, 골든벨 예시·내 세트(같은 저장 키), 붙여넣기(마크다운 표 포함), `#set=` 공유 링크. 확률 점검(1만 회 시뮬레이션) 내장 |

골든벨 퀴즈 붙여넣기 열 순서: `A 문제 · B 정답 · C~F 보기1~4(객관식만, 정답 칸은 1~4 또는 보기 글자) · G 그림 주소`

## 플레이 로그 쓰는 방법

`data/log.json`의 `entries`에 기록을 추가합니다. 날짜순으로 자동 정렬됩니다.

```json
{ "date": "2026-12-01", "type": "release", "title": "다원 개봉!", "body": "성향 분석 서비스 다원을 공개했어요.", "app": "dawon" }
```

- `type`: `release`(신작 개봉) · `update`(업데이트) · `notice`(카페 소식) · `adopted`(제안 채택)
- `app`에 앱 id를 넣으면 룰북 바로가기 링크가 붙습니다.

## 확장팩 제안함 연결 (4단계)

`assets/js/config.js`에 구글 폼의 `formResponse` 주소와 질문별 `entry.번호`를 넣으면, 제안서가 구글 폼에 연결된 시트로 저장됩니다. 값이 비어 있으면 제안함은 "개점 준비 중"으로 표시됩니다.

채택된 제안을 보여 주려면 시트에 '채택' 탭을 만들고 첫 줄을 `제목 | 내용 | 대상 | 상태`로 둔 뒤, 그 탭만 **파일 → 공유 → 웹에 게시 → CSV**로 게시해 주소를 `adoptedCsvUrl`에 넣습니다.

## 내 컴퓨터에서 미리 보기

`apps.json`을 불러오기 때문에 파일을 더블클릭하면 선반이 보이지 않습니다. 폴더에서 아래 명령을 실행한 뒤 `http://localhost:8000`을 여세요.

```bash
python -m http.server 8000
```

## 공개 (GitHub Pages)

저장소 **Settings → Pages → Build and deployment**에서 Source를 `Deploy from a branch`, Branch를 `main` / `/ (root)`로 저장하면
`https://mary-park.github.io/mirim-education-cafe/`에 공개됩니다.

## 이미지

`assets/img/cafe/`의 카페 배경·소품·나뭇결과 `assets/img/apps/dawon-cover.webp`는 Higgsfield(GPT Image 2.6)로 만든 일러스트입니다. `assets/img/apps/goldenbell-cover.webp`(골든벨 퀴즈 표지)와 다른 버전 `goldenbell-cover-alt.webp`도 같은 방식으로 만들었습니다. `assets/img/apps/gift-cover.webp`(이번에는 선물입니다! 표지)와 다른 버전 `gift-cover-alt.webp`도 골든벨 표지를 참고 이미지로 넣어 같은 방식으로 만들었습니다.

## 사장님 소개 고치기

`data/owner.json`에서 인사말(`greeting`), 프로필(`profile`), 좋아하는 것(`likes`), 카페를 연 이유(`story`)를 고칩니다. 캐릭터 그림은 `assets/img/cafe/owner.webp`이고, 다른 버전은 `owner-alt.webp`입니다(`photo` 값을 바꾸면 교체).
