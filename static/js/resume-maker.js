/**
 * FormReady Clean ATS Resume Builder (Safe DOM rendering, Print-to-PDF)
 */

(function () {
  'use strict';

  const fields = {
    name: document.getElementById('res-name'),
    title: document.getElementById('res-title'),
    email: document.getElementById('res-email'),
    phone: document.getElementById('res-phone'),
    location: document.getElementById('res-location'),
    summary: document.getElementById('res-summary'),
    skills: document.getElementById('res-skills'),
    experience: document.getElementById('res-exp'),
    education: document.getElementById('res-edu'),
  };

  const preview = document.getElementById('resume-preview');
  const printBtn = document.getElementById('btn-print-resume');

  function makeEl(tag, text, styleObj) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (styleObj) Object.assign(el.style, styleObj);
    return el;
  }

  function renderResume() {
    if (!preview) return;
    preview.innerHTML = '';

    const nameVal = (fields.name && fields.name.value.trim()) || 'Aarav Sharma';
    const titleVal = (fields.title && fields.title.value.trim()) || 'Junior Software / Data Analyst';
    const contactParts = [
      fields.email && fields.email.value.trim(),
      fields.phone && fields.phone.value.trim(),
      fields.location && fields.location.value.trim(),
    ].filter(Boolean);

    preview.appendChild(
      makeEl('h2', nameVal, { margin: '0 0 2px', fontSize: '1.45rem', color: '#0f172a' })
    );
    preview.appendChild(
      makeEl('div', titleVal, { fontWeight: '600', color: '#2563eb', marginBottom: '6px' })
    );
    if (contactParts.length > 0) {
      preview.appendChild(
        makeEl('div', contactParts.join('  •  '), {
          fontSize: '0.88rem',
          color: '#475569',
          borderBottom: '1.5px solid #cbd5e1',
          paddingBottom: '10px',
          marginBottom: '12px',
        })
      );
    }

    function addSection(heading, bodyText, asBullets) {
      if (!bodyText || !bodyText.trim()) return;
      preview.appendChild(
        makeEl('h3', heading.toUpperCase(), {
          fontSize: '0.86rem',
          letterSpacing: '0.06em',
          color: '#0f172a',
          margin: '12px 0 6px',
          borderBottom: '1px solid #e2e8f0',
          paddingBottom: '3px',
        })
      );
      if (asBullets) {
        const ul = makeEl('ul', '', { margin: '4px 0 0 18px', padding: '0', fontSize: '0.92rem' });
        bodyText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .forEach((line) => {
            ul.appendChild(makeEl('li', line.replace(/^[-•*]\s*/, ''), { marginBottom: '4px' }));
          });
        preview.appendChild(ul);
      } else {
        preview.appendChild(makeEl('p', bodyText.trim(), { margin: '0', fontSize: '0.92rem' }));
      }
    }

    addSection('Professional Summary', fields.summary ? fields.summary.value : '', false);
    addSection('Key Skills', fields.skills ? fields.skills.value : '', false);
    addSection('Experience / Projects', fields.experience ? fields.experience.value : '', true);
    addSection('Education', fields.education ? fields.education.value : '', true);
  }

  Object.values(fields).forEach((input) => {
    if (input) input.addEventListener('input', renderResume);
  });

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      window.print();
    });
  }

  renderResume();
})();
