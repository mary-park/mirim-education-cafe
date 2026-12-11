# 에듀케이션 카페 · 공통 문제 라이브러리

골든벨 퀴즈 · 월척 낚시 퀴즈 · 이번에는 선물입니다! · 주사위 퀴즈 여행 · 홈런! 야구 퀴즈는 모두 **같은 문제 표**를 씁니다.
한 번 만든 문제 세트를 다섯 게임 어디서나 고를 수 있고, 앞으로 만드는 게임도 이 형식을 따릅니다.

## 1. 표준 문제 표 (v1)

| 열 | A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|---|
| 이름 | 문제 | 정답 | 보기1 | 보기2 | 보기3 | 보기4 | 그림 주소 | 힌트 |
| 필수 | ✔ | ✔ | 객관식만 | 객관식만 | 객관식만 | 객관식만 | 선택 | 선택 |

- **주관식**: 보기 칸을 비우고, 정답 칸에 짧은 답(한두 단어)
- **객관식**: 보기1~4를 쓰고, 정답 칸에 **정답 보기 번호(1~4)**. 보기 글자를 그대로 써도 됩니다.
- **그림 주소**: `https://`로 시작하는 그림 주소만 (비워도 됨)
- **힌트**: 초성이나 짧은 실마리 (홈런! 야구 퀴즈 · 주사위 퀴즈 여행 · 퀴즈 오목이 사용)
- 첫 줄에 `문제 | 정답 | …` 머리글이 있으면 자동으로 건너뜁니다.

```
문제	정답	보기1	보기2	보기3	보기4	그림 주소	힌트
우리나라의 수도는?	서울
다음 중 곤충이 아닌 것은?	3	개미	나비	거미	메뚜기
```

## 2. 붙여넣을 때 자동으로 바꿔 주는 것 (`qset.js`)

붙여넣기 칸에 넣는 순간 아래 표들을 표준 탭 표로 바꿔 넣습니다.

| 들어온 표 | 처리 |
|---|---|
| 엑셀·구글 시트 (탭 구분, 셀 안 줄바꿈 포함) | 그대로 |
| AI가 준 **마크다운 표** (`\| 문제 \| 정답 \| …`, `\|---\|` 줄) | 탭 표로 변환 |
| 열 순서가 다른 표 (머리글 이름으로 맞춤) | 표준 순서로 다시 배열 |
| `오답1~3` 열로 된 표 (예전 홈런! 야구 퀴즈 형식) | 정답+오답을 보기 4개로 섞고 정답 번호를 채움 |
| 쉼표(CSV) 표 | 탭 표로 변환 |

알아듣는 머리글: `문제/질문/문항`, `정답/답/정답번호`, `보기1~4/선택지1~4/①~④`, `오답1~3`, `그림/그림 주소/이미지`, `힌트`, `해설`(읽기만 함), `번호/No`(건너뜀)

## 3. 저장 위치

- 브라우저 `localStorage` 키 **`eduCafe.goldenbell.sets.v1`** = 모든 게임이 같이 읽는 '내 세트' 라이브러리
  (이름에 goldenbell이 남아 있는 건 골든벨이 처음 만든 저장소라서이고, 바꾸면 기존 세트가 사라지므로 그대로 둡니다.)
- 세트 하나: `{ id, title, items:[{ q, a, ch?[4], ci?, img? }], updated }`
- 예시 세트: `games/goldenbell/samples.js` (`window.GB_SAMPLES`)

## 4. 새 게임에 붙이는 법

```html
<script src="../../shared/qset/qset.js"></script>
<textarea id="pasteBox" data-eq-mount></textarea>   <!-- AI 요청문 복사 · 표 머리글 복사 · 자동 변환이 붙음 -->
<!-- 게임에 따로 '양식 받기' 단추가 없으면 data-eq-template 을 더하면 도구 줄에 '📄 양식 받기'가 생김 -->
```

```js
EduQSet.parseTable(text)          // 붙여넣은 글 → 줄 배열 (탭·마크다운·' | '·' / '·쉼표)
EduQSet.rowsToItems(rows, {requireAnswer}) // 줄 배열(붙여넣기·엑셀 파일) → { items:[{q,a,ch?,ci?,img?,hint?}], header, bad, noAns }
EduQSet.parse(text)      // → { items:[{q,a,ch,ci,img,hint}], header, problems:[] }
EduQSet.normalize(text)  // → { tsv, count, problems }
EduQSet.aiPrompt({ topic, grade, count, type:'mix'|'choice'|'short', extra })
EduQSet.listSets()       // 저장된 '내 세트' 목록
EduQSet.downloadTemplate()   // 양식 파일 '에듀케이션카페_문제양식.xlsx' (8열, 예시 3줄) → "file"|"copied"|"fail"
EduQSet.copyItems(items)     // 세트를 머리글 포함 8열 탭 표로 복사 (엑셀용 복사)
```

## 5. 게임별 연결 상태

| 게임 | 붙여넣기·엑셀 해석 | 양식 받기 | 엑셀용 복사 | 붙여넣기 칸 도구 |
|---|---|---|---|---|
| 골든벨 퀴즈 | `EduQSet.parseTable` + `EduQSet.rowsToItems` | `downloadTemplate` | `copyItems` | ✔ |
| 월척 낚시 퀴즈 | 〃 | 〃 | 〃 | ✔ |
| 이번에는 선물입니다! | 〃 | 〃 | `copyItems` (고른 세트) | ✔ |
| 주사위 퀴즈 여행 | 〃 (`requireAnswer`) | 〃 | `copyItems` (고른 세트) | ✔ |
| 홈런! 야구 퀴즈 | `EduQSet.parse` → `QSET.item` | 도구 줄 단추 | `copyItems` (지금 세트, 오답 형식은 정답 자리를 고루 배치) | ✔ |
| 퀴즈 오목 | `EduQSet.parseTable` + `EduQSet.rowsToItems` (`requireAnswer`) | `downloadTemplate` | — (공유 링크 `#s=`는 골든벨과 같은 형식) | ✔ |

게임 안의 `parseTable()`·`rowsToItems()`는 이 모듈을 부르는 한 줄짜리 연결 함수만 남아 있습니다. 해석 규칙을 바꿀 때는 **qset.js 한 곳만** 고치면 됩니다.
