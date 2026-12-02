# 퀴즈 오목 (A11) · 개발 중

에듀케이션 카페 수업 게임. 문제를 맞히면 돌 1개를 놓고, 먼저 한 줄을 완성하는 쪽이 이깁니다.
삼목(3×3) · 사목(6×6) · 오목(9×9·11×11·13×13) · 사목 낙하(7×6, 선택지 맨 뒤), 교실 모둠 대항(2색 연합) + 태블릿 1대1.
기획: 프로젝트 문서 `claude/A11-퀴즈오목-상세기획서.md`

## 진행 상황

| 단계 | 내용 | 상태 |
|---|---|---|
| 1 | 판 엔진 + 자동 테스트 | ✅ 완료 |
| 2 | 진행 흐름: 문제 → 맞히면 돌 놓기 / 틀리면 정답 공개 → 다음 차례, 되돌리기·판 끝내기·배지 | ✅ 완료 |
| 3 | 실제 게임 화면 `index.html`: 설정 · 모둠 편성 · 판 수(1판/3판2승/5판3승) · 문제 제한 시간 · 돌 놓기 상의 시간 · 판 결과 · 최종 결과 | ✅ 완료 |
| 4 | 태블릿 1대1 마주 보기 화면 (위쪽 180° 회전, 두 번 눌러 놓기, 주관식 상대 판정, 객관식만 내기) + 교실 '큰 화면' 설정 | ✅ 완료 |
| 5 | 문제 세트 연결 (`shared/qset/qset.js`) | 대기 |
| 6 | 연출 · 효과음 · 돌 테마 | 대기 |
| 7 | 태블릿용 링크·QR | 대기 (`apps.json`에는 `brewing`으로 먼저 등록함) |

## 폴더 구성

```
games/omok/
├─ index.html                게임 화면 (설정 → 모둠 편성 → 게임 → 최종 결과)
├─ style.css
├─ js/samples.js             퀴즈 오목 예시 세트 (window.OMOK_SAMPLES)
├─ js/app.js                 화면 · 타이머 · 키보드
├─ js/engine.js              판 엔진 (화면과 분리, 브라우저 window.OmokEngine / 노드 require)
├─ js/flow.js                진행 흐름 (window.OmokFlow) — engine.js 다음에 불러옴
└─ test/
   ├─ engine.test.js         판 엔진 테스트 17개
   ├─ flow.test.js           진행 흐름 테스트 12개
   ├─ match.test.js          여러 판 승부 테스트 7개 — node --test games/omok/test/*.test.js
   └─ engine-preview.html    시험판 (문제 맞히고 돌 놓기, 차례 배경색, 결과 배지)
```

## 판 엔진 (`js/engine.js`)

| 함수 | 하는 일 |
|---|---|
| `createBoard(mode, size)` | `sam` · `sa`(6×6) · `omok`(9·11·13) · `sadrop`(7×6 낙하) 판 만들기 |
| `place(b, color, r, c)` | 돌 놓기. 낙하 모드는 열 `c`만 봄. `{r, c, color, win, blocked, full}` 또는 `null` |
| `undo(b)` | 마지막 돌 되돌리기 |
| `legalMoves(b)` · `canPlace(b, r, c)` · `dropRow(b, c)` | 둘 수 있는 칸 |
| `winLineAt` · `winner` · `isFull` | N목 이상(장목 인정) 승리 판정, 무승부 |
| `immediateWins(b, color)` · `threats(b)` | 다음 한 수로 완성되는 칸 (위험 알림·막아낸 수) |
| `serialize` · `deserialize` | 새로고침 뒤 이어 하기용 저장 |
| `makeLineup(count)` | 모둠 1~count를 섞어 흑·백에 번갈아 배정 (홀수면 흑이 하나 더) |
| `createTurns` · `currentTurn` · `advanceTurn` | 흑↔백 교대 고정, 색 안에서 모둠 순환, 학생 번호 돌리기 |

- 돌 값: 0 빈칸, 1 흑, 2 백 · 행 0이 맨 위
- "막아낸 수"(`blocked`): 상대가 바로 이길 수 있던 칸에 둔 돌

## 진행 흐름 (`js/flow.js`)

```
question(문제) ──정답──▶ place(돌 놓기) ──▶ 다음 색 차례 question
     └──오답──▶ wrong(정답 공개) ──다음──▶ 다음 색 차례 question
줄 완성 → over(승리) / 판 가득 · 판 끝내기 → over(맞힌 문제 수로 승부)
```

- **문제를 맞혀야만** `place()`가 돌을 놓음 (question·wrong 단계에서는 무시)
- `answer(g, 맞음)` · `check(g, 보기번호)`(객관식 자동 채점) · `next` · `place` · `undo`(한 단계씩) · `swapQuestion` · `pass` · `endNow` · `awards`(정답왕·결정적 한 수·철벽 수비)
- 화면 배경은 지금 차례 색을 따름: 흑 차례 = 어두운 배경, 백 차례 = 밝은 배경

## 게임 화면 (`index.html` · `js/app.js`)

- 설정 저장 키 `eduCafe.omok.cfg.v1` · 문제 세트: 퀴즈 오목 예시, 내 세트(`eduCafe.goldenbell.sets.v1`), 골든벨 예시 세트(`../goldenbell/samples.js`)
- 타이머: 문제 시간이 끝나면 객관식은 오답, 주관식은 정답 공개. 돌 놓기 상의 시간은 끝나도 강제로 넘기지 않고 빨간 안내만. ⏸(P)로 일시정지
- 방식: 교실 모둠 대항(`#game`) / 태블릿 1대1(`#duel`, 흑 아래·백 위 180° 회전, 이름은 저장 안 함)
- 큰 화면: 설정의 체크 또는 게임 중 🔍 버튼 → `body.big` (판·문제·보기 글자 확대, 교실 TV·전자칠판용)
- 키보드: 1~4 보기 · Enter/Space 다음 차례·정답 보기 · Enter 다음 판 · Z 되돌리기 · P 타이머 멈춤
- 여러 판 승부: `createMatch` · `finishGame` · `nextGame` · `matchAwards` (`js/flow.js`)
