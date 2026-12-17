# 🍽️ AI 음식 칼로리 기록장 (Food Calorie Diary)

> Teachable Machine 이미지 분류 모델과 HTML·CSS·JavaScript를 활용해 음식 사진으로 예상 칼로리를 확인하고, 하루 식단을 관리하는 웹 서비스입니다.

---

## 1. 서비스 설명 및 개발 목적

### 개발 목적
식단 관리를 할 때마다 음식의 이름을 검색하고 칼로리를 일일이 입력하는 번거로움을 줄이기 위해 기획했습니다. 사용자가 음식 사진만 업로드하면 AI가 음식 종류를 자동으로 판별하고, 섭취량(인분)에 따른 칼로리와 운동 환산 시간을 직관적으로 계산해 주어 건강한 식습관 형성을 돕습니다.

### 주요 기능
- **AI 음식 사진 인식 (Drag & Drop 지원):** 사진 파일을 클릭하거나 끌어다 놓으면 Teachable Machine 모델이 음식을 분류하고 예측 정확도(%)를 막대 그래프로 표시합니다.
- **인분 조절 & 운동 시간 환산:** 0.5인분 ~ 3인분 단위로 섭취량을 조절할 수 있으며, 예상 칼로리와 걷기(약 4 kcal/분)·달리기(약 10 kcal/분) 환산 시간을 실시간으로 계산합니다. *(※ 칼로리 및 운동 시간은 참고용 추정치입니다.)*
- **일일 목표 칼로리 게이지:** 사용자가 직접 일일 목표 칼로리를 설정할 수 있으며, 섭취율에 따라 게이지 색상이 변화(80% 이상 주의, 100% 초과 경고)합니다.
- **식단 기록 및 자동 저장:** 식사 구분(아침/점심/저녁/간식)과 함께 기록·삭제·초기화가 가능하며, 브라우저 `localStorage`를 활용해 새로고침 후에도 기록과 목표 설정이 유지됩니다.
- **직접 선택 보조 기능:** AI 인식 정확도가 낮거나(60% 미만) 모델 연결 전 테스트 환경에서도 버튼 클릭으로 음식을 직접 선택해 기록할 수 있습니다.

---

## 2. Teachable Machine 모델 및 학습 클래스

- **모델 유형:** Image Project (Standard image model)
- **학습 클래스 (5종):** `라면`, `치킨`, `피자`, `김밥`, `샐러드`
- **데이터 구성:** 각 음식별로 서로 다른 각도·배경의 이미지를 `quick_dataset_builder.html` / `augment_food_dataset.py`로 증강(클래스당 20장 이상)하여 학습에 사용했으며, 시연 시에는 학습에 사용하지 않은 별도의 새 테스트 이미지를 사용합니다.

---

## 3. AI 활용 내용 및 문제 해결

### 생성형 AI 활용 과정 (Vibe Coding)
- **UI/UX 설계:** 직관적인 2열 카드 레이아웃 및 반응형 CSS 구조 초안 생성
- **핵심 로직 구현:** `FileReader` 기반 이미지 미리보기, Teachable Machine `model.predict()` 연동, `localStorage` 데이터 저장 로직 작성
- **문서화:** 프로젝트 구조 정리 및 제출용 `README.md` 작성

### 개발 중 해결한 문제
1. **낮은 정확도 오인식 대응:** AI 예측 정확도가 60% 미만일 때 경고 문구를 표시하고, 사용자가 하단의 [직접 선택] 버튼으로 즉시 수정할 수 있도록 예외 처리를 추가했습니다.
2. **부동소수점 계산 오류 방지:** 인분 조절 시 `0.5` 단위로 증감할 때 발생할 수 있는 JavaScript 소수점 오차를 막기 위해 `Math.round((portion + delta) * 2) / 2`로 보정했습니다.
3. **동일 파일 재업로드 불가 문제:** 같은 이미지 파일을 연속으로 선택할 때 `input[type="file"]`의 `change` 이벤트가 발생하지 않는 문제를 해결하기 위해 업로드 직후 `imageInput.value = ""`로 초기화했습니다.

---

## 4. 파일 구조

```text
food-calorie-diary/
├── index.html          # 웹앱 메인 화면 구조 및 Teachable Machine 라이브러리 로드
├── style.css           # 반응형 레이아웃 및 카드·게이지 UI 스타일
├── script.js           # AI 모델 예측, 칼로리/운동 계산, localStorage 기록 관리 로직
└── README.md           # 프로젝트 설명서
```

---

## 5. 실행 방법

### 로컬 환경에서 실행하기
1. 본 저장소를 다운로드하거나 클론합니다.
2. [Teachable Machine](https://teachablemachine.withgoogle.com/)에서 `라면`, `치킨`, `피자`, `김밥`, `샐러드` 클래스로 학습한 뒤 `Export Model → Upload my model`에서 모델 URL을 복사합니다.
3. `script.js` 파일 상단의 `MODEL_URL` 변수에 복사한 URL을 붙여넣습니다. *(마지막 슬래시 `/` 포함 필수)*
   ```javascript
   const MODEL_URL = "https://teachablemachine.withgoogle.com/models/kBB-JLs1L/";
   ```
4. `index.html` 파일을 웹브라우저(Chrome 등)로 열어 실행합니다.

### GitHub Pages 배포 방법
1. GitHub 저장소에 프로젝트 파일(`index.html`, `style.css`, `script.js`, `README.md`)을 업로드합니다.
2. 저장소의 `Settings` → `Pages` 메뉴로 이동합니다.
3. `Build and deployment`의 `Branch`를 `main` / `/(root)`로 설정하고 **Save**를 클릭합니다.
4. 약 1~2분 후 생성되는 웹앱 실행 URL로 접속하여 시연합니다.