(function () {
  'use strict';

  const wsProto = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  const wsUrl = `${wsProto}${window.location.host}/ws/chat`;

  const wrap = document.createElement('div');
  wrap.className = 'rs-chat-wrap no-print';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'rs-chat-fab';
  toggleBtn.setAttribute('aria-label', 'Open ResizeScan Help Chat');
  toggleBtn.textContent = '💬 Help';

  const box = document.createElement('div');
  box.className = 'rs-chat-box';
  box.hidden = true;

  const header = document.createElement('div');
  header.className = 'rs-chat-head';
  const titleEl = document.createElement('strong');
  titleEl.textContent = 'ResizeScan Help';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'rs-chat-close';
  closeBtn.setAttribute('aria-label', 'Close help chat');
  closeBtn.textContent = '✕';
  header.append(titleEl, closeBtn);

  const quickBar = document.createElement('div');
  quickBar.className = 'rs-chat-chips';
  ['SSC Photo', 'PAN Size', 'Doc Scanner', 'Joiner', 'Privacy'].forEach((label) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'rs-chat-chip';
    chip.textContent = label;
    chip.addEventListener('click', () => sendQuestion(label));
    quickBar.appendChild(chip);
  });

  const messages = document.createElement('div');
  messages.className = 'rs-chat-msgs';

  const form = document.createElement('form');
  form.className = 'rs-chat-form';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Ask: SSC photo, PAN, PDF...';
  input.maxLength = 300;
  input.required = true;
  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.textContent = 'Send';
  form.append(input, sendBtn);

  box.append(header, quickBar, messages, form);
  wrap.append(box, toggleBtn);
  document.body.appendChild(wrap);

  function addMsg(sender, text, link) {
    const row = document.createElement('div');
    row.className = sender === 'user' ? 'rs-msg rs-msg-user' : 'rs-msg rs-msg-bot';
    const p = document.createElement('span');
    p.textContent = text;
    row.appendChild(p);
    if (link && link.url && link.url.startsWith('/')) {
      const a = document.createElement('a');
      a.href = link.url;
      a.textContent = link.label || 'Open Tool →';
      a.className = 'rs-msg-link';
      row.appendChild(a);
    }
    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
  }

  let ws = null;
  let pendingQueue = [];
  let greeted = false;

  function connectWS() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      while (pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ message: pendingQueue.shift() }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (greeted && data.reply && data.reply.startsWith('Hi!')) return;
        if (data.reply && data.reply.startsWith('Hi!')) greeted = true;
        addMsg('bot', data.reply, data.link);
      } catch (e) {}
    };

    ws.onclose = () => {
      ws = null;
    };
  }

  function sendQuestion(text) {
    const clean = (text || '').trim();
    if (!clean) return;
    addMsg('user', clean, null);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ message: clean }));
    } else {
      pendingQueue.push(clean);
      connectWS();
    }
  }

  toggleBtn.addEventListener('click', () => {
    box.hidden = !box.hidden;
    if (!box.hidden) {
      connectWS();
      input.focus();
    }
  });

  closeBtn.addEventListener('click', () => {
    box.hidden = true;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sendQuestion(text);
  });
})();
