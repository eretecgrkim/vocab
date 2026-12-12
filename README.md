# 토익 비즈니스 영단어 웹앱

예문 빈칸에 단어를 직접 써 보며 외우는 영단어 앱이에요. 하루 40개씩, 틀린 단어는 간격 반복(SM-2 방식)으로 다시 나와요. 빌드 없이 파일만 올리면 동작해요.

## 파일
- `index.html` 화면, `app.js` 동작, `words.json` 단어 1,250개 (하루 40개씩 32일, 마지막 Day 32는 10개)
- `manifest.json`, `icon-192.png`, `icon-512.png` 홈 화면 추가용
- `sw.js` 오프라인용(한 번 열면 인터넷 없이도 열려요)

## GitHub에 올리기 (PC 웹 기준)
1. github.com에 로그인하고 오른쪽 위 **+** → **New repository**를 눌러요.
2. 이름(예: `vocab`)을 쓰고 **Public**을 고른 뒤 **Create repository**를 눌러요. 무료 계정은 Public 저장소만 Pages를 쓸 수 있어요.
3. 만들어진 화면에서 **uploading an existing file**을 누르고, 압축을 푼 파일들을 모두 끌어다 놓은 뒤 **Commit changes**를 눌러요. 파일이 폴더 안이 아니라 저장소 맨 위에 있어야 해요.
4. 저장소의 **Settings** → 왼쪽 **Pages**에서 Branch를 **main**, 폴더를 **/(root)**로 고르고 **Save**를 눌러요.
5. 1~2분 뒤 같은 화면 위쪽에 주소(`https://아이디.github.io/vocab/`)가 나와요.

## 휴대폰에서 쓰기
- 안드로이드 크롬으로 위 주소를 열고, 오른쪽 위 ⋮ → **홈 화면에 추가**(또는 **앱 설치**)를 누르면 앱처럼 쓸 수 있어요.
- 소리가 안 나면 휴대폰 설정에서 **텍스트 음성 변환(TTS)** 엔진에 영어 음성이 설치돼 있는지 확인해 주세요. 앱의 소리 설정에서 목소리를 고를 수 있어요.

## 알아 둘 점
- 학습 기록은 그 휴대폰 브라우저에만 저장돼요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에는 앱의 **기록 백업 → 내보내기**로 파일을 저장해 두세요.
- Public 저장소라 단어 파일과 코드는 누구나 볼 수 있어요. 학습 기록은 올라가지 않아요.
- 단어를 늘리려면 `words.json` **맨 뒤에** 같은 형식으로 추가하세요. 예문의 정답 자리는 `[ ]`로 감싸요. 중간에 끼워 넣으면 Day 구성이 밀려요.
- 파일을 고쳐 다시 올렸다면 `sw.js` 맨 위의 버전 숫자(지금은 `toeic-vocab-2`)도 하나 올려 주세요. 그래야 휴대폰에 새 버전이 받아져요.

## 출처와 라이선스
- Day 16부터의 650단어는 TOEIC Service List 1.2 (Charles Browne, Brent Culligan)에서 빈도 순으로 골랐어요. https://www.newgeneralservicelist.com/toeic-service-list
- 이 목록은 Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0) 라이선스예요. https://creativecommons.org/licenses/by-sa/4.0/
- 한국어 뜻과 예문은 이 앱용으로 새로 썼어요. 그래서 `words.json`도 같은 CC BY-SA 4.0으로 공개해요. 고쳐서 다시 나눌 때도 출처와 이 라이선스를 그대로 적어 주세요.
