# 홈런! 야구 퀴즈 (A10)

에듀케이션 카페 수업 게임. 문제를 맞히면 수비 때는 투수(9칸 + 구종), 공격 때는 타자(공이 올 칸 예측)가 되어 점수를 얻는 팀 대항 게임입니다.
기획: 프로젝트 문서 `claude/A10-퀴즈야구-상세기획서.md`

## 폴더 구성

```
games/baseball/
├─ index.html        화면 뼈대 (설정 · 경기 · 결과)
├─ style.css         모든 스타일
├─ js/
│  ├─ logic.js       확률 판정 · 시뮬레이션 (콘솔에서 simulate(10000))
│  ├─ qset.js        문제 세트 연결 (골든벨 내 세트·예시 세트 · #set= 공유 링크)
│  ├─ sfx.js         효과음 (Web Audio 합성, 소리 파일 없음)
│  ├─ stage3d.js     3D 경기장 · 캐릭터 · 카메라 · 연출
│  └─ app.js         설정 화면 · 게임 진행 · 키보드
└─ vendor/
   ├─ three.min.js   Three.js r128 (MIT)
   └─ lz-string.min.js  lz-string 1.4.4 (MIT)
```

- 빌드 없음. 폴더째 올리면 GitHub Pages에서 바로 동작합니다.
- 스크립트는 위 순서대로 불러와야 합니다(index.html에 이미 들어 있음).
- 3D·압축 도구를 폴더 안에 넣어 두었기 때문에 학교망에서 CDN이 막혀도 동작합니다. 외부로 나가는 요청은 Google Fonts뿐이며, 막히면 기본 글꼴로 보입니다.
- WebGL이 안 되는 PC에서는 3D 없이 단순한 화면으로 게임이 계속 진행됩니다.

## 주소

- 게임: `https://mary-park.github.io/mirim-education-cafe/games/baseball/`
- 공유 링크로 열기: `…/games/baseball/#set=<압축값>`
- 내 세트로 열기: `…/games/baseball/?id=<세트 id>` (골든벨 퀴즈에서 만든 세트 id)
- 골든벨 예시 세트는 `../goldenbell/samples.js`를 함께 불러와 씁니다.

## 쉬는 시간 놀이 버전 (play.html)

`play.html`은 문제 없이 바로 투수·타자 작전을 고르는 놀이 화면입니다(3층 생활·게임 선반 `baseball-play`). 게임 코드는 `js/app.js`를 함께 쓰고, `<body data-mode="play">`일 때만 문제 단계를 건너뜁니다. 설정·저장 기록은 퀴즈 버전과 따로 보관합니다.
주사위 퀴즈 여행도 같은 방식으로 `games/dice/?play` 주소가 놀이 버전입니다(`dice-play`).

## 카페 선반 등록

`data/apps.json`의 `baseball` 항목(현재 `status: brewing`, 사장님 테스트용). 공개할 때 `status`를 `open`으로 바꾸고 `url`, `released`를 넣습니다.

## 나중에 바꿀 것

- `shared/qset/qset.js`가 완성되면 `js/qset.js`를 지우고 공통 모듈로 교체 (공유 링크 압축 형식 통일)
- 그때 `vendor/lz-string.min.js`도 `shared/qset/lz-string.min.js`를 쓰도록 경로 변경

## 확인 순서 (올린 뒤)

1. 설정 화면 → 예시 세트로 경기 시작 → 투수·타자 한 번씩
2. 표 붙여넣기, 공유 링크 만들기 → 다른 브라우저에서 링크 열기
3. 교실 TV PC에서 3D가 끊기지 않는지, 소리 크기가 적당한지
