/**
 * FormReady Exam Age Eligibility Calculator
 */

(function () {
  'use strict';

  const dobInput = document.getElementById('age-dob');
  const cutoffInput = document.getElementById('age-cutoff');
  const minAgeInput = document.getElementById('age-min');
  const maxAgeInput = document.getElementById('age-max');
  const relaxInput = document.getElementById('age-relax');
  const calcBtn = document.getElementById('btn-calc-age');
  const resultBox = document.getElementById('age-result');

  // Default cutoff date to today
  if (cutoffInput && !cutoffInput.value) {
    const today = new Date();
    cutoffInput.value = today.toISOString().slice(0, 10);
  }

  document.querySelectorAll('[data-age-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-age-preset]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (minAgeInput) minAgeInput.value = btn.dataset.min || '18';
      if (maxAgeInput) maxAgeInput.value = btn.dataset.max || '30';
      if (dobInput && dobInput.value) calculateAge();
    });
  });

  function calculateDiff(dobDate, targetDate) {
    let years = targetDate.getFullYear() - dobDate.getFullYear();
    let months = targetDate.getMonth() - dobDate.getMonth();
    let days = targetDate.getDate() - dobDate.getDate();

    if (days < 0) {
      const prevMonthLastDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), 0).getDate();
      days += prevMonthLastDay;
      months -= 1;
    }
    if (months < 0) {
      months += 12;
      years -= 1;
    }
    return { years, months, days };
  }

  function calculateAge() {
    if (!dobInput || !cutoffInput || !resultBox) return;
    if (!dobInput.value || !cutoffInput.value) {
      window.showToast('Please select both Date of Birth and Cutoff Date.');
      return;
    }

    const dob = new Date(dobInput.value + 'T00:00:00');
    const cutoff = new Date(cutoffInput.value + 'T00:00:00');
    if (dob > cutoff) {
      resultBox.innerHTML = '<strong style="color:var(--danger)">Date of Birth cannot be after the Cutoff Date.</strong>';
      return;
    }

    const diff = calculateDiff(dob, cutoff);
    const minAge = Number(minAgeInput ? minAgeInput.value : 18);
    const maxAge = Number(maxAgeInput ? maxAgeInput.value : 30);
    const relax = Number(relaxInput ? relaxInput.value : 0);
    const effectiveMax = maxAge + relax;

    const exactYears = diff.years + diff.months / 12 + diff.days / 365.25;
    const isEligible = diff.years >= minAge && (diff.years < effectiveMax || (diff.years === effectiveMax && diff.months === 0 && diff.days === 0));

    resultBox.innerHTML = `
      <div style="font-size:1.35rem;font-weight:800;margin-bottom:8px;">
        ${diff.years} Years, ${diff.months} Months, ${diff.days} Days
      </div>
      <div class="stat-pill ${isEligible ? 'good' : ''}" style="display:inline-block;margin-bottom:8px;">
        ${isEligible ? '✅ Eligible for Exam Age Limit' : '❌ Outside Entered Age Limit'}
      </div>
      <p style="margin:6px 0 0;color:var(--text-muted);font-size:0.9rem;">
        Allowed range with relaxation: <strong>${minAge} to ${effectiveMax} years</strong>
        (Decimal age approx: ${exactYears.toFixed(2)} yrs). Always verify official notification dates.
      </p>
    `;
  }

  if (calcBtn) {
    calcBtn.addEventListener('click', calculateAge);
  }
})();
