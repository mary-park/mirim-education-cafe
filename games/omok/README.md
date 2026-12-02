# 퀴즈 오목 (A11) · 개발 중

에듀케이션 카페 수업 게임. 문제를 맞히면 돌 1개를 놓고, 먼저 한 줄을 완성하는 쪽이 이깁니다.
삼목(3×3) · 사목(7×6 낙하, 6×6 자유) · 오목(9×9·11×11·13×13), 교실 모둠 대항(2색 연합) + 태블릿 1대1.
기획: 프로젝트 문서 `claude/A11-퀴즈오목-상세기획서.md`

## 진행 상황

| 단계 | 내용 | 상태 |
|---|---|---|
| 1 | 판 엔진 + 자동 테스트 | ✅ 완료 |
| 2 | 상태 머신 (설정 → 편성 → 차례 → 판 종료 → 결과) | 대기 |
| 3 | 교실 모둠 대항 화면 | 대기 |
| 4 | 태블릿 1대1 화면 | 대기 |
| 5 | 문제 세트 연결 (`shared/qset/qset.js`) | 대기 |
| 6 | 연출 · 효과음 · 돌 테마 | 대기 |
| 7 | 태블릿용 링크·QR, `apps.json` 등록 | 대기 |

## 폴더 구성

```
games/omok/
├─ js/engine.js              판 엔진 (화면과 분리, 브라우저 window.OmokEngine / 노드 require)
└─ test/
   ├─ engine.test.js         자동 테스트 — node --test games/omok/test/engine.test.js
   └─ engine-preview.html    판 엔진 시험판 (모드별로 직접 두어 보기, 모둠 편성 확인)
```

## 판 엔진 (`js/engine.js`)

| 함수 | 하는 일 |
|---|---|
| `createBoard(mode, size)` | `sam` · `sa`(낙하) · `safree` · `omok`(9·11·13) 판 만들기 |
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
