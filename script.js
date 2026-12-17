// =========================================================
// 1. Teachable Machine 모델 URL (마지막 슬래시 "/" 필수)
//    예) "https://teachablemachine.withgoogle.com/models/AbCdEfGhI/"
// =========================================================
const MODEL_URL = "https://teachablemachine.withgoogle.com/models/kBB-JLs1L/";

// 음식별 기본 정보 (Teachable Machine 클래스 이름과 정확히 일치시켜 주세요)
const FOOD_DB = {
    "라면":   { emoji: "🍜", kcal: 500, serving: "1그릇(약 120g 봉지 기준)" },
    "치킨":   { emoji: "🍗", kcal: 580, serving: "1인분(약 2~3조각 기준)" },
    "피자":   { emoji: "🍕", kcal: 520, serving: "2조각 기준" },
    "김밥":   { emoji: "🍙", kcal: 450, serving: "1줄 기준" },
    "샐러드": { emoji: "🥗", kcal: 180, serving: "1볼(드레싱 포함 기준)" }
};

// 인식 정확도 경고 기준 (%)
const MIN_CONFIDENCE = 60;

// localStorage 키
const STORAGE_MEALS_KEY = "foodCalorieMeals";
const STORAGE_GOAL_KEY = "foodCalorieGoal";

// =========================================================
// 2. 앱 상태 변수
// =========================================================
let model = null;
let selectedFood = null;
let portion = 1;
let hasUploadedImage = false;

let dailyGoal = loadGoal();
let meals = loadMeals();

// =========================================================
// 3. DOM 요소 참조
// =========================================================
const modelStatus = document.getElementById("model-status");
const dropZone = document.getElementById("drop-zone");
const imageInput = document.getElementById("image-input");
const uploadPlaceholder = document.getElementById("upload-placeholder");
const previewImg = document.getElementById("preview-img");
const predictBtn = document.getElementById("predict-btn");

const detectedFoodEl = document.getElementById("detected-food");
const confidenceBar = document.getElementById("confidence-bar");
const confidenceText = document.getElementById("confidence-text");
const confidenceWarning = document.getElementById("confidence-warning");

const foodInfoEmoji = document.getElementById("food-info-emoji");
const selectedFoodName = document.getElementById("selected-food-name");
const servingDesc = document.getElementById("serving-desc");
const mealTypeSelect = document.getElementById("meal-type-select");
const portionMinusBtn = document.getElementById("portion-minus");
const portionPlusBtn = document.getElementById("portion-plus");
const portionValueEl = document.getElementById("portion-value");
const calcKcalEl = document.getElementById("calc-kcal");
const walkMinEl = document.getElementById("walk-min");
const runMinEl = document.getElementById("run-min");
const addMealBtn = document.getElementById("add-meal-btn");

const dailyGoalInput = document.getElementById("daily-goal-input");
const saveGoalBtn = document.getElementById("save-goal-btn");
const goalBar = document.getElementById("goal-bar");
const goalStatusText = document.getElementById("goal-status-text");
const goalRemainText = document.getElementById("goal-remain-text");

const todayDateEl = document.getElementById("today-date");
const totalCountEl = document.getElementById("total-count");
const resetBtn = document.getElementById("reset-btn");
const mealListEl = document.getElementById("meal-list");

// =========================================================
// 4. 초기 실행 및 이벤트 등록
// =========================================================
function init() {
    // 오늘 날짜 표시
    todayDateEl.textContent = new Date().toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short"
    });

    // 모델 URL 연결 여부 표시
    if (MODEL_URL.includes("YOUR_MODEL_ID")) {
        modelStatus.textContent = "모델 URL 미연결 (테스트 모드)";
    } else {
        modelStatus.textContent = "모델 연결됨";
        modelStatus.classList.add("ready");
    }

    dailyGoalInput.value = dailyGoal;
    renderGoal();
    renderMealList();

    // 사진 업로드 클릭 & 키보드 지원
    dropZone.addEventListener("click", () => imageInput.click());
    dropZone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            imageInput.click();
        }
    });

    imageInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        handleFile(file);
        imageInput.value = ""; // 같은 파일 다시 선택 가능하도록 초기화
    });

    // 드래그 앤 드롭 지원
    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("dragover");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        handleFile(file);
    });

    // AI 다시 분석 버튼
    predictBtn.addEventListener("click", () => {
        if (hasUploadedImage) runPrediction();
    });

    // 직접 선택 버튼 (테스트 및 오인식 보조용)
    document.querySelectorAll(".manual-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const foodName = btn.dataset.food;
            hideWarning();
            detectedFoodEl.textContent = `${foodName} (직접 선택)`;
            confidenceBar.style.width = "100%";
            confidenceText.textContent = "직접 선택한 음식입니다.";
            selectFood(foodName);
        });
    });

    // 인분 조절 (0.5 ~ 3인분)
    portionMinusBtn.addEventListener("click", () => updatePortion(-0.5));
    portionPlusBtn.addEventListener("click", () => updatePortion(0.5));

    // 식단 추가
    addMealBtn.addEventListener("click", addMeal);

    // 일일 목표 칼로리 저장
    saveGoalBtn.addEventListener("click", saveGoal);

    // 전체 초기화
    resetBtn.addEventListener("click", () => {
        if (meals.length === 0) return;
        if (!confirm("오늘 기록된 식단을 모두 삭제할까요?")) return;
        meals = [];
        saveMeals();
        renderGoal();
        renderMealList();
    });
}

// =========================================================
// 5. 이미지 로드 및 Teachable Machine 예측
// =========================================================
function handleFile(file) {
    if (!file || !file.type.startsWith("image/")) {
        showWarning("이미지 파일(JPG, PNG, WEBP 등)만 업로드할 수 있습니다.");
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.onload = () => {
            hasUploadedImage = true;
            predictBtn.disabled = false;
            runPrediction();
        };
        previewImg.src = e.target.result;
        previewImg.hidden = false;
        uploadPlaceholder.hidden = true;
    };
    reader.readAsDataURL(file);
}

async function loadModelIfNeeded() {
    if (MODEL_URL.includes("YOUR_MODEL_ID")) {
        showWarning("script.js 상단의 MODEL_URL을 본인 모델 주소로 바꿔주세요. 연결 전에는 아래 [직접 선택] 버튼으로 테스트할 수 있습니다.");
        return false;
    }

    if (model) return true;

    modelStatus.textContent = "모델 로딩 중...";
    modelStatus.classList.remove("ready");

    try {
        model = await tmImage.load(MODEL_URL + "model.json", MODEL_URL + "metadata.json");
        modelStatus.textContent = "모델 준비 완료";
        modelStatus.classList.add("ready");
        return true;
    } catch (error) {
        console.error("모델 로드 오류:", error);
        modelStatus.textContent = "모델 연결 실패";
        showWarning("모델을 불러오지 못했습니다. MODEL_URL과 인터넷 연결을 확인해주세요.");
        return false;
    }
}

async function runPrediction() {
    const isLoaded = await loadModelIfNeeded();
    if (!isLoaded) return;

    detectedFoodEl.textContent = "분석 중...";
    predictBtn.disabled = true;

    try {
        const predictions = await model.predict(previewImg);

        // 가장 확률이 높은 클래스 찾기
        let top = predictions[0];
        for (let i = 1; i < predictions.length; i++) {
            if (predictions[i].probability > top.probability) {
                top = predictions[i];
            }
        }

        const label = top.className.trim();
        const confidence = Math.round(top.probability * 100);

        detectedFoodEl.textContent = label;
        confidenceBar.style.width = `${confidence}%`;
        confidenceText.textContent = `정확도: ${confidence}%`;

        if (!FOOD_DB[label]) {
            showWarning(`"${label}"은(는) FOOD_DB에 등록되지 않은 클래스입니다. script.js의 FOOD_DB 이름을 확인해주세요.`);
            clearSelectedFood();
            return;
        }

        selectFood(label);

        if (confidence < MIN_CONFIDENCE) {
            showWarning(`정확도가 ${MIN_CONFIDENCE}% 미만입니다. 음식 사진이 잘 보이는지 확인하거나 아래 [직접 선택]으로 수정하세요.`);
        } else {
            hideWarning();
        }
    } catch (error) {
        console.error("예측 오류:", error);
        showWarning("사진을 분석하는 중 오류가 발생했습니다.");
    } finally {
        predictBtn.disabled = false;
    }
}

// =========================================================
// 6. 음식 선택, 인분 조절, 운동 환산 계산
// =========================================================
function selectFood(foodName) {
    const info = FOOD_DB[foodName];
    if (!info) return;

    selectedFood = foodName;
    portion = 1;

    foodInfoEmoji.textContent = info.emoji;
    selectedFoodName.textContent = foodName;
    servingDesc.textContent = `${info.serving} · 약 ${info.kcal.toLocaleString()} kcal`;
    addMealBtn.disabled = false;

    renderCalculation();
}

function clearSelectedFood() {
    selectedFood = null;
    foodInfoEmoji.textContent = "🍽️";
    selectedFoodName.textContent = "등록된 음식을 선택해주세요";
    servingDesc.textContent = "1인분 기준 예상 칼로리가 표시됩니다.";
    portionValueEl.textContent = "1인분";
    calcKcalEl.textContent = "0 kcal";
    walkMinEl.textContent = "0분";
    runMinEl.textContent = "0분";
    addMealBtn.disabled = true;
}

function updatePortion(delta) {
    if (!selectedFood) return;
    const next = Math.round((portion + delta) * 2) / 2;
    if (next < 0.5 || next > 3) return;
    portion = next;
    renderCalculation();
}

function renderCalculation() {
    if (!selectedFood) return;
    const info = FOOD_DB[selectedFood];
    const totalKcal = Math.round(info.kcal * portion);

    // 운동 환산 (보통 걷기 약 4 kcal/분, 달리기 약 10 kcal/분 추정)
    const walkMinutes = Math.round(totalKcal / 4);
    const runMinutes = Math.round(totalKcal / 10);

    portionValueEl.textContent = `${portion}인분`;
    calcKcalEl.textContent = `${totalKcal.toLocaleString()} kcal`;
    walkMinEl.textContent = `${walkMinutes}분`;
    runMinEl.textContent = `${runMinutes}분`;
}

// =========================================================
// 7. 식단 기록 저장 및 일일 목표 게이지
// =========================================================
function addMeal() {
    if (!selectedFood) return;
    const info = FOOD_DB[selectedFood];
    const kcal = Math.round(info.kcal * portion);
    const time = new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });

    meals.unshift({
        id: Date.now(),
        food: selectedFood,
        mealType: mealTypeSelect.value,
        portion,
        kcal,
        time
    });

    saveMeals();
    renderGoal();
    renderMealList();
}

function deleteMeal(id) {
    meals = meals.filter((item) => item.id !== id);
    saveMeals();
    renderGoal();
    renderMealList();
}

function saveGoal() {
    const val = Number(dailyGoalInput.value);
    if (!val || val < 500 || val > 10000) {
        alert("일일 목표 칼로리는 500 ~ 10,000 kcal 사이로 입력해주세요.");
        dailyGoalInput.value = dailyGoal;
        return;
    }
    dailyGoal = Math.round(val);
    localStorage.setItem(STORAGE_GOAL_KEY, String(dailyGoal));
    renderGoal();
}

function renderGoal() {
    const totalKcal = meals.reduce((sum, item) => sum + item.kcal, 0);
    const percent = Math.round((totalKcal / dailyGoal) * 100);
    const remain = dailyGoal - totalKcal;

    goalBar.style.width = `${Math.min(100, percent)}%`;
    goalBar.classList.remove("warning", "over");
    if (percent > 100) {
        goalBar.classList.add("over");
    } else if (percent >= 80) {
        goalBar.classList.add("warning");
    }

    goalStatusText.textContent = `${totalKcal.toLocaleString()} / ${dailyGoal.toLocaleString()} kcal (${percent}%)`;
    goalRemainText.textContent = remain >= 0
        ? `남은 칼로리: ${remain.toLocaleString()} kcal`
        : `목표 초과: ${Math.abs(remain).toLocaleString()} kcal`;
}

function renderMealList() {
    totalCountEl.textContent = String(meals.length);
    mealListEl.innerHTML = "";

    if (meals.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-msg";
        empty.textContent = "아직 기록된 식단이 없습니다.";
        mealListEl.appendChild(empty);
        return;
    }

    meals.forEach((item) => {
        const li = document.createElement("li");
        li.className = "meal-item";

        const infoDiv = document.createElement("div");
        infoDiv.className = "meal-info";

        const badge = document.createElement("span");
        badge.className = "meal-badge";
        badge.textContent = item.mealType;

        const nameEl = document.createElement("strong");
        const emoji = FOOD_DB[item.food] ? FOOD_DB[item.food].emoji : "🍽️";
        nameEl.textContent = `${emoji} ${item.food}`;

        const meta = document.createElement("span");
        meta.className = "meal-meta";
        meta.textContent = `${item.portion}인분 · ${item.time}`;

        infoDiv.append(badge, nameEl, meta);

        const rightDiv = document.createElement("div");
        rightDiv.className = "meal-right";

        const kcalEl = document.createElement("strong");
        kcalEl.textContent = `${item.kcal.toLocaleString()} kcal`;

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "delete-btn";
        delBtn.textContent = "삭제";
        delBtn.addEventListener("click", () => deleteMeal(item.id));

        rightDiv.append(kcalEl, delBtn);
        li.append(infoDiv, rightDiv);
        mealListEl.appendChild(li);
    });
}

// =========================================================
// 8. 유틸리티 (저장소 & 경고 메시지)
// =========================================================
function loadMeals() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_MEALS_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function saveMeals() {
    localStorage.setItem(STORAGE_MEALS_KEY, JSON.stringify(meals));
}

function loadGoal() {
    const saved = Number(localStorage.getItem(STORAGE_GOAL_KEY));
    return saved >= 500 && saved <= 10000 ? saved : 2000;
}

function showWarning(msg) {
    confidenceWarning.textContent = msg;
    confidenceWarning.hidden = false;
}

function hideWarning() {
    confidenceWarning.hidden = true;
    confidenceWarning.textContent = "";
}

init();