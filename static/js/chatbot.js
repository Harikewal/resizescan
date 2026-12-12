(function () {
  'use strict';

  const wsProto = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  const wsUrl = `${wsProto}${window.location.host}/ws/chat`;
  const storageKey = 'rs_help_chat_history';

  const toolContext = {
    ssc: ['SSC Photo & Signature', 'Check size limits', 'How to upload', 'Add name and date'],
    upsc: ['UPSC Photo & Signature', 'Check size limits', 'UPSC dimensions', 'How to upload'],
    railway: ['Railway & IBPS', 'Check size limits', 'Signature rules', 'Thumb & declaration'],
    pan: ['PAN Card', 'PAN size limits', 'NSDL or UTIITSL', 'Signature size'],
    neet: ['NEET / JEE', 'Passport photo size', 'Postcard photo size', 'Signature & thumb'],
    compressor: ['Photo Compressor', 'Choose target KB', 'Custom dimensions', 'Keep aspect ratio'],
    signature: ['Signature Cleaner', 'Clean the background', 'Signature size', 'Rotate image'],
    passport: ['A4 Photo Sheet', 'Choose photo count', 'Print quality', 'Cut lines'],
    format: ['Image Converter', 'Convert to JPG', 'Remove EXIF data', 'Choose quality'],
    scanner: ['Document Scanner', 'Crop document', 'Magic Scan', 'Export PDF'],
    pdf: ['Image to PDF', 'Add multiple images', 'Target PDF size', 'A4 layout'],
    'merge-pdf': ['PDF Merger', 'Merge PDFs', 'Page range', 'Reorder pages'],
    age: ['Age Calculator', 'Check eligibility', 'Category relaxation', 'Cutoff date'],
    resume: ['Resume Maker', 'Add experience', 'One-page resume', 'Export PDF'],
    typing: ['Typing Test', 'Start 35 WPM test', 'Check accuracy', 'View personal best'],
    'rent-receipt': ['HRA Rent Receipt', 'Create receipt', 'Landlord PAN', 'Payment method'],
    invoice: ['GST Invoice', 'Create invoice', 'GST calculation', 'Export PDF'],
    joiner: ['Photo & Signature Joiner', 'Vertical or side-by-side', 'Target KB', 'Download JPG']
  };

  const toolKey = document.body.dataset.tool || '';
  const context = toolContext[toolKey];
  const welcomeText = context
    ? `I can help with ${context[0]} on this page. Ask about dimensions, KB limits, or how to use the tool.`
    : 'Hi! How can I help? Ask about exam photos, document scans, PDFs, or support.';
  const quickLabels = context
    ? context.slice(1)
    : ['SSC Photo size', 'PAN size', 'Document Scanner', 'PDF tools', 'Privacy'];

  const wrap = document.createElement('div');
  wrap.className = 'rs-chat-wrap no-print';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'rs-chat-fab';
  toggleBtn.setAttribute('aria-label', 'Open ResizeScan Help Chat');
  toggleBtn.innerHTML = '<span>💬</span><span>Need help?</span>';

  const box = document.createElement('div');
  box.className = 'rs-chat-box';
  box.hidden = true;

  const header = document.createElement('div');
  header.className = 'rs-chat-head';
  const titleWrap = document.createElement('div');
  titleWrap.className = 'rs-chat-title-wrap';
  const avatar = document.createElement('span');
  avatar.className = 'rs-chat-avatar';
  avatar.textContent = '✨';
  const titleText = document.createElement('div');
  const titleEl = document.createElement('strong');
  titleEl.textContent = 'ResizeScan Assistant';
  const statusEl = document.createElement('span');
  statusEl.className = 'rs-chat-status';
  statusEl.textContent = '○ Tap Help to start';
  titleText.append(titleEl, statusEl);
  titleWrap.append(avatar, titleText);

  const headActions = document.createElement('div');
  headActions.className = 'rs-chat-head-actions';
  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'rs-chat-icon-btn';
  resetBtn.setAttribute('aria-label', 'Clear chat');
  resetBtn.title = 'Clear chat';
  resetBtn.textContent = '↺';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'rs-chat-icon-btn';
  closeBtn.setAttribute('aria-label', 'Close help chat');
  closeBtn.textContent = '✕';
  headActions.append(resetBtn, closeBtn);
  header.append(titleWrap, headActions);

  const quickBar = document.createElement('div');
  quickBar.className = 'rs-chat-chips';
  quickLabels.forEach((label) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'rs-chat-chip';
    chip.textContent = label;
    chip.addEventListener('click', () => sendQuestion(label));
    quickBar.appendChild(chip);
  });

  const messages = document.createElement('div');
  messages.className = 'rs-chat-msgs';
  messages.setAttribute('role', 'log');
  messages.setAttribute('aria-live', 'polite');

  const scrollBtn = document.createElement('button');
  scrollBtn.type = 'button';
  scrollBtn.className = 'rs-chat-scroll-bottom';
  scrollBtn.setAttribute('aria-label', 'Scroll to latest message');
  scrollBtn.textContent = '↓';
  scrollBtn.addEventListener('click', () => messages.scrollTo({ top: messages.scrollHeight, behavior: 'smooth' }));

  const form = document.createElement('form');
  form.className = 'rs-chat-form';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Ask about a tool or size...';
  input.maxLength = 300;
  input.required = true;
  input.setAttribute('aria-label', 'Chat message');
  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.textContent = 'Send';
  form.append(input, sendBtn);

  const footer = document.createElement('div');
  footer.className = 'rs-chat-footer';
  footer.innerHTML = '<a href="/contact">Contact support</a><span>•</span><button type="button" data-report-chat>Report a problem</button>';
  footer.querySelector('[data-report-chat]').addEventListener('click', () => sendQuestion('I found a problem and need to report an issue'));

  box.append(header, quickBar, messages, scrollBtn, form, footer);
  wrap.append(box, toggleBtn);
  document.body.appendChild(wrap);

  let ws = null;
  let pendingQueue = [];
  let typingEl = null;
  let history = [];

  function timeText() {
    return new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }).format(new Date());
  }

  function saveHistory() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(history.slice(-30))); } catch (e) {}
  }

  function scrollToLatest() {
    messages.scrollTop = messages.scrollHeight;
    updateScrollButton();
  }

  function updateScrollButton() {
    const hasOverflow = messages.scrollHeight > messages.clientHeight + 20;
    const isAtBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 24;
    scrollBtn.hidden = !hasOverflow || isAtBottom;
  }

  messages.addEventListener('scroll', updateScrollButton);

  function showTyping() {
    if (typingEl) return;
    typingEl = document.createElement('div');
    typingEl.className = 'rs-msg rs-msg-bot rs-msg-typing';
    typingEl.setAttribute('aria-label', 'Assistant is typing');
    typingEl.innerHTML = '<span class="rs-typing-dots"><i></i><i></i><i></i></span>';
    messages.appendChild(typingEl);
    scrollToLatest();
  }

  function hideTyping() {
    if (typingEl) {
      typingEl.remove();
      typingEl = null;
    }
  }

  function copyText(text, button) {
    const done = () => {
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = 'Copy'; }, 1400);
    };
    const failed = () => {
      button.textContent = 'Copy failed';
      setTimeout(() => { button.textContent = 'Copy'; }, 1400);
    };
    const fallback = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      try {
        area.select();
        if (document.execCommand('copy')) done();
        else failed();
      } catch (e) {
        failed();
      } finally {
        area.remove();
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function safeAppPath(value) {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
    try {
      const target = new URL(value, window.location.origin);
      return target.origin === window.location.origin
        ? `${target.pathname}${target.search}${target.hash}`
        : null;
    } catch (e) {
      return null;
    }
  }

  function addFollowUps(row, toolHref) {
    const followUps = document.createElement('div');
    followUps.className = 'rs-msg-followups';
    const labels = toolHref
      ? [{ label: 'Open this tool', link: toolHref }, { label: 'Privacy help', question: 'Privacy' }, { label: 'Contact support', link: '/contact' }]
      : [{ label: 'SSC Photo', question: 'SSC Photo' }, { label: 'PAN size', question: 'PAN size' }, { label: 'PDF tools', question: 'PDF tools' }];
    labels.forEach((item) => {
      const chip = document.createElement(item.link ? 'a' : 'button');
      chip.className = 'rs-followup-chip';
      chip.textContent = item.label;
      if (item.link) {
        chip.href = safeAppPath(item.link) || '/contact';
      } else {
        chip.type = 'button';
        chip.addEventListener('click', () => sendQuestion(item.question));
      }
      followUps.appendChild(chip);
    });
    row.appendChild(followUps);
  }

  function addMsg(sender, text, link, persist = true) {
    hideTyping();
    const messageText = typeof text === 'string' ? text : String(text || '');
    const toolHref = link ? safeAppPath(link.url) : null;
    const row = document.createElement('div');
    row.className = sender === 'user' ? 'rs-msg rs-msg-user' : 'rs-msg rs-msg-bot';

    const bubble = document.createElement('div');
    bubble.className = 'rs-msg-bubble';
    const p = document.createElement('span');
    p.textContent = messageText;
    bubble.appendChild(p);

    if (toolHref) {
      const a = document.createElement('a');
      a.href = toolHref;
      a.textContent = link.label || 'Open Tool →';
      a.className = 'rs-msg-link';
      bubble.appendChild(a);
    }

    const meta = document.createElement('div');
    meta.className = 'rs-msg-meta';
    meta.appendChild(document.createTextNode(timeText()));
    if (sender === 'user') meta.appendChild(document.createTextNode(' • Sent'));

    if (sender === 'bot') {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'rs-msg-copy';
      copyBtn.textContent = 'Copy';
      copyBtn.setAttribute('aria-label', 'Copy assistant reply');
      copyBtn.addEventListener('click', () => copyText(messageText, copyBtn));
      meta.appendChild(copyBtn);
    }

    row.append(bubble, meta);
    if (sender === 'bot') addFollowUps(row, toolHref);
    messages.appendChild(row);
    scrollToLatest();

    if (persist) {
      history.push({
        sender,
        text: messageText.slice(0, 2000),
        link: toolHref ? { label: String(link.label || 'Open Tool →').slice(0, 100), url: toolHref } : null,
      });
      saveHistory();
    }
  }

  function loadHistory() {
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      if (Array.isArray(stored) && stored.length) {
        history = stored
          .filter((item) => item && (item.sender === 'bot' || item.sender === 'user') && typeof item.text === 'string')
          .slice(-30)
          .map((item) => ({
            sender: item.sender,
            text: item.text.slice(0, 2000),
            link: item.link && safeAppPath(item.link.url)
              ? { label: String(item.link.label || 'Open Tool →').slice(0, 100), url: safeAppPath(item.link.url) }
              : null,
          }));
        history.forEach((item) => addMsg(item.sender, item.text, item.link, false));
        if (!history.length) addMsg('bot', welcomeText, null);
        return;
      }
    } catch (e) {}
    addMsg('bot', welcomeText, null);
  }

  function connectWS() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    statusEl.textContent = '● Connecting...';
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      statusEl.textContent = '● Online • Instant replies';
      while (pendingQueue.length && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ message: pendingQueue.shift() }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.reply && data.reply.startsWith('Hi!')) return;
        if (typeof data.reply === 'string' && data.reply) addMsg('bot', data.reply, data.link);
      } catch (e) {}
    };

    ws.onclose = () => {
      ws = null;
      hideTyping();
      statusEl.textContent = '○ Reconnect by sending a message';
    };

    ws.onerror = () => {
      statusEl.textContent = '○ Connection unavailable';
    };
  }

  function sendQuestion(text) {
    const clean = (text || '').trim();
    if (!clean) return;
    addMsg('user', clean, null);
    showTyping();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ message: clean }));
    } else {
      pendingQueue.push(clean);
      connectWS();
    }
  }

  loadHistory();

  toggleBtn.addEventListener('click', () => {
    box.hidden = false;
    wrap.classList.add('open');
    toggleBtn.hidden = true;
    connectWS();
    input.focus();
  });

  closeBtn.addEventListener('click', () => {
    box.hidden = true;
    wrap.classList.remove('open');
    toggleBtn.hidden = false;
  });

  resetBtn.addEventListener('click', () => {
    messages.textContent = '';
    history = [];
    try { sessionStorage.removeItem(storageKey); } catch (e) {}
    addMsg('bot', welcomeText, null);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sendQuestion(text);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !box.hidden) closeBtn.click();
  });
})();
