/* ==========================================================================
   약사고등학교 발표 도우미 - Core Logic (JavaScript)
   Features: Real-time Parser, Preset System, Decelerating Roulette, 
             Web Audio Synth, Responsive Clock
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // 1. DOM 요소 선택
    const clockEl = document.getElementById('current-time');
    
    // 명단 입력 및 프리셋 관련
    const studentTextarea = document.getElementById('student-textarea');
    const poolCounterEl = document.getElementById('pool-counter');
    const btnClearList = document.getElementById('btn-clear-list');
    const drawnChipsContainer = document.getElementById('drawn-chips-container');
    const btnResetPool = document.getElementById('btn-reset-pool');
    
    const presetSelect = document.getElementById('preset-select');
    const presetNameInput = document.getElementById('preset-name-input');
    const btnSavePreset = document.getElementById('btn-save-preset');
    const btnDeletePreset = document.getElementById('btn-delete-preset');
    
    // 추첨 관련
    const rollingDisplay = document.getElementById('rolling-display');
    const excludeChecked = document.getElementById('exclude-checked');
    const btnDraw = document.getElementById('btn-draw');
    
    // 당첨 모달 관련
    const winnerModal = document.getElementById('winner-modal');
    const winnerNameEl = document.getElementById('winner-name');
    const btnCloseModal = document.getElementById('btn-close-modal');
    
    // 타이머 관련
    const timerMinutesEl = document.getElementById('timer-minutes');
    const timerSecondsEl = document.getElementById('timer-seconds');
    const timerDisplay = document.getElementById('timer-display');
    const btnTimerReset = document.getElementById('btn-timer-reset');
    const btnTimerToggle = document.getElementById('btn-timer-toggle');
    const timerToggleIcon = document.getElementById('timer-toggle-icon');
    const timerToggleText = document.getElementById('timer-toggle-text');
    const presetTimerBtns = document.querySelectorAll('.timer-presets button');
    const btnTimerMinusMin = document.getElementById('timer-minus-min');
    const btnTimerPlusMin = document.getElementById('timer-plus-min');

    // 2. 상태 관리 변수
    let students = [];       // 전체 학생 명단
    let drawnStudents = [];  // 이미 뽑힌 학생 명단
    let timerInterval = null;
    let totalSeconds = 180;  // 기본 3분 (180초)
    let initialTimerSeconds = 180; // 초기 설정 시간 저장용 (리셋 시 사용)
    let isTimerRunning = false;
    let isDrawing = false;   // 추첨 진행 여부

    // Lucide 아이콘 초기 렌더링
    lucide.createIcons();

    // ==========================================================================
    // [기능 1] 실시간 시계 헤더 구현
    // ==========================================================================
    function updateClock() {
        const now = new Date();
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const secs = String(now.getSeconds()).padStart(2, '0');
        clockEl.textContent = `${hrs}:${mins}:${secs}`;
    }
    updateClock();
    setInterval(updateClock, 1000);

    // ==========================================================================
    // [기능 2] 명단 파싱 및 로컬 상태 동기화
    // ==========================================================================
    function parseStudentList() {
        const text = studentTextarea.value;
        // 쉼표(,), 엔터(줄바꿈), 세미콜론(;) 기준으로 쪼개고 앞뒤 공백 제거
        students = text.split(/[\n,;]+/)
                       .map(name => name.trim())
                       .filter(name => name.length > 0);
        
        // 유효하지 않은 당첨자 필터링 (명단에서 삭제된 경우)
        drawnStudents = drawnStudents.filter(name => students.includes(name));
        
        updateCounters();
        renderDrawnChips();
        saveToLocalStorage();
    }

    function updateCounters() {
        const total = students.length;
        const drawnCount = drawnStudents.length;
        const available = excludeChecked.checked ? (total - drawnCount) : total;
        
        poolCounterEl.textContent = `대기 ${available}명 / 전체 ${total}명`;
    }

    function saveToLocalStorage() {
        localStorage.setItem('yaksa_students', studentTextarea.value);
        localStorage.setItem('yaksa_drawn', JSON.stringify(drawnStudents));
    }

    // ==========================================================================
    // [기능 3] 학급 프리셋 시스템
    // ==========================================================================
    // 기본 샘플 명단 (최초 실행 시 제공할 더미 명단)
    const defaultSample = "김민준, 이서연, 박예준, 최아윤, 정도윤, 강서윤, 조시우, 윤서현, 장지호, 임하은, 한지후, 오민서, 서준우, 신윤아, 권건우, 황지원, 안유준, 송채원, 전우진, 홍지아";

    function loadPresets() {
        let presets = JSON.parse(localStorage.getItem('yaksa_presets') || '{}');
        
        // 프리셋이 아예 없는 최초 로드 시 기본 예시 프리셋 주입
        if (Object.keys(presets).length === 0) {
            presets = {
                "★ [예시] 1학년 1반": defaultSample
            };
            localStorage.setItem('yaksa_presets', JSON.stringify(presets));
        }

        // 드롭다운 초기화 및 리빌드
        presetSelect.innerHTML = '<option value="">학급 선택...</option>';
        Object.keys(presets).forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            presetSelect.appendChild(opt);
        });
    }

    function saveCurrentPreset() {
        const presetName = presetNameInput.value.trim();
        if (!presetName) {
            alert('저장할 학급 이름을 입력해 주세요! (예: 1학년 3반)');
            return;
        }

        const presets = JSON.parse(localStorage.getItem('yaksa_presets') || '{}');
        presets[presetName] = studentTextarea.value;
        localStorage.setItem('yaksa_presets', JSON.stringify(presets));
        
        presetNameInput.value = '';
        loadPresets();
        presetSelect.value = presetName; // 방금 저장한 프리셋 자동 선택
        alert(`'${presetName}' 명단이 성공적으로 저장되었습니다!`);
    }

    function deletePreset() {
        const selected = presetSelect.value;
        if (!selected) {
            alert('삭제할 학급 프리셋을 선택해 주세요.');
            return;
        }

        if (confirm(`정말로 '${selected}' 프리셋을 삭제하시겠습니까?`)) {
            const presets = JSON.parse(localStorage.getItem('yaksa_presets') || '{}');
            delete presets[selected];
            localStorage.setItem('yaksa_presets', JSON.stringify(presets));
            
            loadPresets();
            alert('삭제 완료되었습니다.');
        }
    }

    presetSelect.addEventListener('change', () => {
        const selected = presetSelect.value;
        if (!selected) return;

        const presets = JSON.parse(localStorage.getItem('yaksa_presets') || '{}');
        if (presets[selected]) {
            studentTextarea.value = presets[selected];
            drawnStudents = []; // 새 학급 불러오기 시 뽑힌 인원 초기화
            parseStudentList();
        }
    });

    // ==========================================================================
    // [기능 4] 뽑힌 명단 (히스토리 칩) 관리
    // ==========================================================================
    function renderDrawnChips() {
        drawnChipsContainer.innerHTML = '';
        
        if (drawnStudents.length === 0) {
            drawnChipsContainer.innerHTML = '<div class="empty-drawn-tip">아직 뽑힌 사람이 없습니다.</div>';
            return;
        }

        drawnStudents.forEach(name => {
            const chip = document.createElement('div');
            chip.className = 'drawn-chip';
            chip.innerHTML = `
                <span>${name}</span>
                <button type="button" class="btn-remove-chip" data-name="${name}">&times;</button>
            `;
            drawnChipsContainer.appendChild(chip);
        });

        // 칩 삭제 버튼 이벤트 바인딩
        drawnChipsContainer.querySelectorAll('.btn-remove-chip').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const nameToRemove = e.target.getAttribute('data-name');
                drawnStudents = drawnStudents.filter(n => n !== nameToRemove);
                parseStudentList();
            });
        });
    }

    // ==========================================================================
    // [기능 5] 극적인 랜덤 추첨 엔진 (감속 룰렛)
    // ==========================================================================
    function getAvailablePool() {
        if (excludeChecked.checked) {
            return students.filter(name => !drawnStudents.includes(name));
        }
        return students;
    }

    function runLottery() {
        if (isDrawing) return;
        
        const pool = getAvailablePool();
        if (pool.length === 0) {
            if (students.length === 0) {
                alert('학생 명단을 먼저 입력해 주세요!');
            } else {
                alert('모든 학생이 추첨되었습니다! 대상 리셋 버튼을 누르거나 제외 옵션을 꺼주세요.');
            }
            return;
        }

        // 상태 전환
        isDrawing = true;
        btnDraw.disabled = true;
        btnDraw.classList.add('loading');
        rollingDisplay.innerHTML = '';
        
        const rollEl = document.createElement('div');
        rollEl.className = 'rolling-active';
        rollingDisplay.appendChild(rollEl);

        let duration = 2000; // 전체 작동 시간 (2초)
        let startTime = Date.now();
        let currentInterval = 40; // 시작 속도 (40ms 단위 갱신)
        
        // 감속 루프 제어용 재귀 함수
        function roll() {
            const elapsed = Date.now() - startTime;
            
            // 랜덤 이름 뿌리기
            const randomIndex = Math.floor(Math.random() * pool.length);
            rollEl.textContent = pool[randomIndex];

            if (elapsed < duration) {
                // 경과 시간에 따라 롤링 주기를 점차 늘려(감속) 극적인 연출 제공
                const progress = elapsed / duration;
                if (progress > 0.5) currentInterval = 70;
                if (progress > 0.75) currentInterval = 130;
                if (progress > 0.9) currentInterval = 250;
                
                setTimeout(roll, currentInterval);
            } else {
                // 최종 당첨자 결정
                const finalWinner = pool[Math.floor(Math.random() * pool.length)];
                
                // 애니메이션 일시 정지 후 0.4초 딜레이 주어 긴장감 극대화
                rollEl.textContent = finalWinner;
                rollEl.style.transform = 'scale(1.2)';
                rollEl.style.transition = 'transform 0.3s ease';
                
                setTimeout(() => {
                    showWinner(finalWinner);
                }, 400);
            }
        }

        roll();
    }

    function showWinner(winner) {
        // 모달 팝업 세팅
        winnerNameEl.textContent = winner;
        winnerModal.classList.add('active');

        // 상태 업데이트
        if (excludeChecked.checked && !drawnStudents.includes(winner)) {
            drawnStudents.push(winner);
            parseStudentList();
        }

        // 제어 복구
        isDrawing = false;
        btnDraw.disabled = false;
        btnDraw.classList.remove('loading');
        
        // 디스플레이 화면 복원
        rollingDisplay.innerHTML = `<div class="rolling-placeholder" style="color: var(--accent); font-weight: 900; font-size: 2.2rem; text-shadow: 0 0 15px var(--accent-glow);">${winner} 당첨!</div>`;
    }

    // ==========================================================================
    // [기능 6] Web Audio API 기반 깔끔한 알람 사운드 엔진
    // ==========================================================================
    // 사용자가 첫 클릭을 한 직후 오디오 컨텍스트가 활성화되도록 구조화
    let audioCtx = null;

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    // 선명하고 경쾌한 신시사이저 비프 경고음 합성
    function playAlarmSound() {
        initAudio();
        if (!audioCtx) return;

        // 브라우저 보류 상태 대비 재개 처리
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const now = audioCtx.currentTime;
        
        // 3연속 맑은 전자 벨소리 연출 (미-솔-도 화음 계열 비프)
        const notes = [659.25, 783.99, 1046.50]; // E5, G5, C6 주파수
        notes.forEach((freq, index) => {
            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            
            osc.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            osc.type = 'sine'; // 부드러운 사인파
            osc.frequency.value = freq;
            
            // 노트 타이밍 설계 (0.2초 간격)
            const noteStart = now + (index * 0.22);
            const noteEnd = noteStart + 0.18;
            
            // 부드러운 볼륨 감쇠(Envelope)로 틱 잡음 방지
            gainNode.gain.setValueAtTime(0, noteStart);
            gainNode.gain.linearRampToValueAtTime(0.25, noteStart + 0.03); // 볼륨 Peak
            gainNode.gain.exponentialRampToValueAtTime(0.001, noteEnd); // Decay
            
            osc.start(noteStart);
            osc.stop(noteEnd);
        });
    }

    // ==========================================================================
    // [기능 7] 정밀 발표 타이머 기능
    // ==========================================================================
    function updateTimerUI() {
        const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
        const secs = String(totalSeconds % 60).padStart(2, '0');
        
        timerMinutesEl.textContent = mins;
        timerSecondsEl.textContent = secs;

        // 긴급 경고 (10초 미만) 스타일링 분기
        if (totalSeconds <= 10 && totalSeconds > 0) {
            timerDisplay.classList.add('timer-danger');
        } else if (totalSeconds === 0) {
            timerDisplay.classList.add('timer-danger', 'timer-blink');
        } else {
            timerDisplay.classList.remove('timer-danger', 'timer-blink');
        }
    }

    function startTimer() {
        if (isTimerRunning) return;
        initAudio(); // 브라우저 오디오 오동작 방지용 컨텍스트 예열
        
        isTimerRunning = true;
        timerToggleIcon.setAttribute('data-lucide', 'pause');
        timerToggleText.textContent = '일시정지';
        lucide.createIcons();

        // 1초마다 카운트다운 진행
        timerInterval = setInterval(() => {
            if (totalSeconds > 0) {
                totalSeconds--;
                updateTimerUI();
            } else {
                // 종료 시
                stopTimer();
                playAlarmSound();
            }
        }, 1000);
    }

    function stopTimer() {
        if (!isTimerRunning) return;
        
        isTimerRunning = false;
        clearInterval(timerInterval);
        timerInterval = null;
        
        timerToggleIcon.setAttribute('data-lucide', 'play');
        timerToggleText.textContent = '시작';
        lucide.createIcons();
    }

    function resetTimer() {
        stopTimer();
        totalSeconds = initialTimerSeconds;
        updateTimerUI();
    }

    function setTimerPreset(seconds) {
        stopTimer();
        initialTimerSeconds = seconds;
        totalSeconds = seconds;
        updateTimerUI();
    }

    // 3. 이벤트 바인딩 및 초기화
    // ==========================================================================
    
    // 명단 텍스트 및 제외 옵션 변경 리스너
    studentTextarea.addEventListener('input', parseStudentList);
    excludeChecked.addEventListener('change', updateCounters);
    
    // 명단 비우기 및 추첨 대상 초기화
    btnClearList.addEventListener('click', () => {
        if (confirm('정말로 명단을 모두 비우시겠습니까?')) {
            studentTextarea.value = '';
            drawnStudents = [];
            parseStudentList();
        }
    });

    btnResetPool.addEventListener('click', () => {
        drawnStudents = [];
        parseStudentList();
        alert('추첨 상태가 리셋되었습니다. 모든 학생을 다시 뽑을 수 있습니다!');
    });

    // 추첨 버튼 클릭
    btnDraw.addEventListener('click', () => {
        initAudio(); // 오디오 트리거 예열
        runLottery();
    });

    // 모달 닫기
    btnCloseModal.addEventListener('click', () => {
        winnerModal.classList.remove('active');
    });

    winnerModal.addEventListener('click', (e) => {
        if (e.target === winnerModal) {
            winnerModal.classList.remove('active');
        }
    });

    // 프리셋 버튼 등록
    btnSavePreset.addEventListener('click', saveCurrentPreset);
    btnDeletePreset.addEventListener('click', deletePreset);

    // 타이머 퀵 프리셋 바인딩
    presetTimerBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            // 프리셋 버튼 활성화 스타일링 교체
            presetTimerBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const secs = parseInt(btn.getAttribute('data-time'), 10);
            setTimerPreset(secs);
        });
    });

    // 타이머 커스텀 미세 조정 (분 단위)
    btnTimerMinusMin.addEventListener('click', () => {
        if (totalSeconds > 60) {
            totalSeconds -= 60;
            initialTimerSeconds = totalSeconds;
            updateTimerUI();
        }
    });

    btnTimerPlusMin.addEventListener('click', () => {
        totalSeconds += 60;
        initialTimerSeconds = totalSeconds;
        updateTimerUI();
    });

    // 타이머 토글 및 리셋
    btnTimerToggle.addEventListener('click', () => {
        if (isTimerRunning) {
            stopTimer();
        } else {
            startTimer();
        }
    });

    btnTimerReset.addEventListener('click', resetTimer);

    // ==========================================================================
    // 최초 로드 시 데이터 주입 및 활성화
    // ==========================================================================
    // 1) 로컬스토리지 복구 또는 기본 샘플 대입
    const savedList = localStorage.getItem('yaksa_students');
    if (savedList !== null) {
        studentTextarea.value = savedList;
    } else {
        studentTextarea.value = defaultSample;
    }

    try {
        const savedDrawn = localStorage.getItem('yaksa_drawn');
        if (savedDrawn !== null) {
            drawnStudents = JSON.parse(savedDrawn);
        }
    } catch (e) {
        drawnStudents = [];
    }

    // 2) 데이터 파싱 및 UI 리드로잉
    parseStudentList();
    loadPresets();
    
    // 3) 기본 3분 프리셋 버튼 활성화
    presetTimerBtns.forEach(btn => {
        if (btn.getAttribute('data-time') === "180") {
            btn.classList.add('active');
        }
    });
    setTimerPreset(180);
});
