/**
 * ResizeScan Exam Typing Speed Test Engine
 * Supports SSC CHSL (35 WPM), SSC CGL DEST (27 WPM / Key Depressions),
 * RRB NTPC (30 WPM), real-time highlighting, Net WPM, Accuracy, and local history.
 * 100% client-side, XSS-safe DOM updates, zero external dependencies.
 */

(function () {
  'use strict';

  const PASSAGES = [
    {
      title: 'Digital Public Infrastructure & Governance',
      text: 'Digital public infrastructure has transformed how citizens access essential government services across cities and villages. Online verification, instant document formatting, and paperless workflows save hours of travel and reduce paperwork errors. When applicants prepare clear photographs, accurate signatures, and properly sized PDFs before starting a form, submissions become smooth and reliable.',
    },
    {
      title: 'Renewable Energy & Solar Growth in India',
      text: 'Solar energy adoption has grown rapidly as households, schools, and small factories look for clean and affordable electricity. Rooftop solar panels reduce monthly power bills while supporting national clean energy targets. Regular panel maintenance, proper inverter sizing, and net metering policies help families recover their installation investment within a few years.',
    },
    {
      title: 'Effective Study Habits for Competitive Exams',
      text: 'Consistent daily practice matters far more than last-minute cramming for any competitive examination. Dividing the syllabus into small weekly goals, solving previous question papers under timed conditions, and reviewing mistakes calmly build lasting confidence. Maintaining good sleep, proper hydration, and short breaks keeps concentration sharp throughout preparation.',
    },
    {
      title: 'Financial Literacy & Smart Monthly Budgeting',
      text: 'Managing personal finances begins with tracking monthly income, fixed household expenses, and emergency savings carefully. Setting aside a fixed percentage of earnings before discretionary spending builds long-term financial stability. Comparing loan interest rates, avoiding unnecessary debt, and understanding basic tax rules empower young professionals to make sound decisions.',
    },
    {
      title: 'Space Science & Satellite Applications',
      text: 'Modern weather forecasting, agricultural planning, and disaster alerts depend heavily on accurate satellite observations. Remote sensing instruments monitor crop health, water reservoirs, and cyclone paths in real time. Affordable launch vehicles and skilled engineering teams have enabled ambitious planetary missions while delivering practical benefits to everyday life on Earth.',
    },
    {
      title: 'Numbers & Punctuation Practice (Exam Drill)',
      text: 'Notice No. 45/2026: Candidates appearing for Paper-II must report at 08:30 AM with 2 passport photos (20 KB to 50 KB) and 1 original ID card. Total vacancies increased from 1,450 to 1,825 across 12 zones. Verify all dates (01-01-2027), roll numbers, and fee receipts carefully before 11:59 PM on 31-12-2026.',
    },
  ];

  const EXAMS = {
    chsl: { label: 'SSC CHSL (35 WPM)', targetWpm: 35, defaultMinutes: 5 },
    cgl: { label: 'SSC CGL DEST (27 WPM)', targetWpm: 27, defaultMinutes: 5 },
    rrb: { label: 'RRB NTPC (30 WPM)', targetWpm: 30, defaultMinutes: 5 },
    practice: { label: 'Quick Practice (1 Min)', targetWpm: 30, defaultMinutes: 1 },
  };

  const HISTORY_KEY = 'resizescan_typing_history';

  const examTabs = document.getElementById('typing-exam-tabs');
  const durationSelect = document.getElementById('typing-duration');
  const passageSelect = document.getElementById('typing-passage');
  const backspaceToggle = document.getElementById('typing-allow-backspace');
  const promptBox = document.getElementById('typing-prompt');
  const inputBox = document.getElementById('typing-input');
  const restartBtn = document.getElementById('btn-typing-restart');
  const nextPassageBtn = document.getElementById('btn-typing-next');
  const finishBtn = document.getElementById('btn-typing-finish');
  const shareScoreBtn = document.getElementById('btn-typing-share');

  const statTimer = document.getElementById('tt-timer');
  const statNetWpm = document.getElementById('tt-net-wpm');
  const statGrossWpm = document.getElementById('tt-gross-wpm');
  const statAccuracy = document.getElementById('tt-accuracy');
  const statKeys = document.getElementById('tt-keys');
  const resultBanner = document.getElementById('tt-result-banner');
  const historyBody = document.getElementById('tt-history-body');

  if (!promptBox || !inputBox) return;

  let activeExam = 'chsl';
  let activePassageIdx = 0;
  let totalSeconds = 300;
  let remainingSeconds = 300;
  let timerId = null;
  let started = false;
  let finished = false;
  let totalKeystrokes = 0;
  let prevInputLen = 0;
  let spanChars = [];
  let currentText = '';

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function populatePassages() {
    if (!passageSelect) return;
    passageSelect.innerHTML = '';
    PASSAGES.forEach((p, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = p.title;
      passageSelect.appendChild(opt);
    });
  }

  function renderPromptText() {
    const p = PASSAGES[activePassageIdx] || PASSAGES[0];
    // Repeat passage smoothly if long duration needs more words
    const neededChars = Math.max(900, totalSeconds * 8);
    let combined = p.text;
    while (combined.length < neededChars) {
      combined += ' ' + p.text;
    }
    currentText = combined;

    promptBox.innerHTML = '';
    spanChars = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < currentText.length; i++) {
      const span = document.createElement('span');
      span.textContent = currentText[i];
      if (i === 0) span.className = 'tt-cur';
      spanChars.push(span);
      frag.appendChild(span);
    }
    promptBox.appendChild(frag);
    promptBox.scrollTop = 0;
  }

  function computeMetrics() {
    const typed = inputBox.value;
    const len = typed.length;
    let correct = 0;
    let errors = 0;

    for (let i = 0; i < spanChars.length; i++) {
      const span = spanChars[i];
      if (i < len) {
        if (typed[i] === currentText[i]) {
          span.className = 'tt-ok';
          correct++;
        } else {
          span.className = 'tt-err';
          errors++;
        }
      } else if (i === len && !finished) {
        span.className = 'tt-cur';
      } else {
        span.className = '';
      }
    }

    // Keep current cursor span scrolled comfortably into view
    if (len < spanChars.length) {
      const curEl = spanChars[len];
      const relTop = curEl.offsetTop - promptBox.offsetTop;
      if (relTop > promptBox.scrollTop + promptBox.clientHeight - 44) {
        promptBox.scrollTop = Math.max(0, relTop - 44);
      }
    }

    const elapsedSec = Math.max(1, totalSeconds - remainingSeconds);
    const elapsedMin = elapsedSec / 60;
    const grossWpm = Math.round((len / 5) / elapsedMin);
    const netWpm = Math.max(0, Math.round(((len - errors) / 5) / elapsedMin));
    const accuracy = len > 0 ? Math.round((correct / len) * 100) : 100;

    if (statNetWpm) statNetWpm.textContent = `${netWpm} WPM`;
    if (statGrossWpm) statGrossWpm.textContent = `${grossWpm} WPM`;
    if (statAccuracy) statAccuracy.textContent = `${accuracy}%`;
    if (statKeys) statKeys.textContent = String(totalKeystrokes);

    return { netWpm, grossWpm, accuracy, errors, typedLen: len };
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHistory(entry) {
    const list = loadHistory();
    list.unshift(entry);
    const trimmed = list.slice(0, 6);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
    renderHistory();
  }

  function renderHistory() {
    if (!historyBody) return;
    const list = loadHistory();
    historyBody.innerHTML = '';
    if (list.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.style.color = 'var(--text-muted)';
      td.textContent = 'Complete a test to record your Personal Best scores locally on this device.';
      tr.appendChild(td);
      historyBody.appendChild(tr);
      return;
    }

    list.forEach((item) => {
      const tr = document.createElement('tr');
      [item.date, item.exam, `${item.netWpm} WPM`, `${item.accuracy}%`].forEach((val) => {
        const td = document.createElement('td');
        td.textContent = val;
        tr.appendChild(td);
      });
      historyBody.appendChild(tr);
    });
  }

  function finishTest() {
    if (finished) return;
    finished = true;
    clearInterval(timerId);
    timerId = null;
    inputBox.disabled = true;
    if (finishBtn) finishBtn.disabled = true;

    const metrics = computeMetrics();
    const examInfo = EXAMS[activeExam] || EXAMS.chsl;
    const passed = metrics.netWpm >= examInfo.targetWpm && metrics.accuracy >= 90;

    if (resultBanner) {
      resultBanner.style.display = 'block';
      resultBanner.className = 'info-note';
      resultBanner.style.borderLeftColor = passed ? 'var(--accent)' : 'var(--warn)';
      resultBanner.style.background = passed ? 'var(--accent-soft)' : 'var(--warn-soft)';
      resultBanner.innerHTML = '';

      const titleEl = document.createElement('strong');
      titleEl.textContent = passed
        ? `✅ Target Achieved! Net Speed: ${metrics.netWpm} WPM (${metrics.accuracy}% Accuracy)`
        : `⏱️ Test Complete — Net Speed: ${metrics.netWpm} WPM (${metrics.accuracy}% Accuracy)`;
      const subEl = document.createElement('div');
      subEl.style.marginTop = '4px';
      subEl.textContent = `${examInfo.label} target: ${examInfo.targetWpm} WPM & ≥90% accuracy • Keystrokes: ${totalKeystrokes} • Errors: ${metrics.errors}`;

      resultBanner.appendChild(titleEl);
      resultBanner.appendChild(subEl);
    }

    if (metrics.typedLen >= 10) {
      saveHistory({
        date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        exam: examInfo.label,
        netWpm: metrics.netWpm,
        accuracy: metrics.accuracy,
      });
    }

    if (shareScoreBtn) {
      shareScoreBtn.style.display = 'inline-flex';
      shareScoreBtn.dataset.lastScore = `${metrics.netWpm} WPM (${metrics.accuracy}% accuracy) in ${examInfo.label}`;
    }
  }

  function startTimer() {
    if (started) return;
    started = true;
    if (finishBtn) finishBtn.disabled = false;
    timerId = setInterval(() => {
      remainingSeconds -= 1;
      if (statTimer) statTimer.textContent = formatTime(Math.max(0, remainingSeconds));
      computeMetrics();
      if (remainingSeconds <= 0) {
        finishTest();
      }
    }, 1000);
  }

  function resetTest() {
    clearInterval(timerId);
    timerId = null;
    started = false;
    finished = false;
    totalKeystrokes = 0;
    prevInputLen = 0;

    const mins = durationSelect ? Number(durationSelect.value) : 5;
    totalSeconds = Math.max(60, mins * 60);
    remainingSeconds = totalSeconds;

    if (statTimer) statTimer.textContent = formatTime(remainingSeconds);
    if (statNetWpm) statNetWpm.textContent = '0 WPM';
    if (statGrossWpm) statGrossWpm.textContent = '0 WPM';
    if (statAccuracy) statAccuracy.textContent = '100%';
    if (statKeys) statKeys.textContent = '0';
    if (resultBanner) resultBanner.style.display = 'none';
    if (shareScoreBtn) shareScoreBtn.style.display = 'none';
    if (finishBtn) finishBtn.disabled = true;

    inputBox.value = '';
    inputBox.disabled = false;
    renderPromptText();
  }

  // Event listeners
  if (examTabs) {
    examTabs.querySelectorAll('[data-typing-exam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        examTabs.querySelectorAll('[data-typing-exam]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeExam = btn.dataset.typingExam || 'chsl';
        const ex = EXAMS[activeExam];
        if (ex && durationSelect) {
          durationSelect.value = String(ex.defaultMinutes);
        }
        resetTest();
      });
    });
  }

  if (durationSelect) {
    durationSelect.addEventListener('change', resetTest);
  }

  if (passageSelect) {
    passageSelect.addEventListener('change', () => {
      activePassageIdx = Number(passageSelect.value) || 0;
      resetTest();
    });
  }

  if (nextPassageBtn) {
    nextPassageBtn.addEventListener('click', () => {
      activePassageIdx = (activePassageIdx + 1) % PASSAGES.length;
      if (passageSelect) passageSelect.value = String(activePassageIdx);
      resetTest();
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener('click', resetTest);
  }

  if (finishBtn) {
    finishBtn.addEventListener('click', finishTest);
  }

  if (shareScoreBtn) {
    shareScoreBtn.addEventListener('click', () => {
      const score = shareScoreBtn.dataset.lastScore || 'a typing test';
      const msg = encodeURIComponent(
        `I just scored ${score} on ResizeScan's free Exam Typing Speed Test! Practice daily here: ${window.location.href}`
      );
      window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
    });
  }

  inputBox.addEventListener('keydown', (e) => {
    if (finished) return;
    if (e.key === 'Backspace' && backspaceToggle && !backspaceToggle.checked) {
      e.preventDefault();
    }
  });

  inputBox.addEventListener('input', () => {
    if (finished) return;
    const curLen = inputBox.value.length;
    const delta = Math.abs(curLen - prevInputLen);
    totalKeystrokes += Math.max(1, delta);
    prevInputLen = curLen;
    if (!started && curLen > 0) {
      startTimer();
    }
    computeMetrics();
  });

  // Prevent pasting into the typing test box
  inputBox.addEventListener('paste', (e) => {
    e.preventDefault();
    window.showToast('Paste is disabled during typing practice.');
  });

  populatePassages();
  renderHistory();
  resetTest();
})();
