(function () {
  "use strict";

  if (window.__LEONIDICH_WIDGET_LOADED__) return;
  window.__LEONIDICH_WIDGET_LOADED__ = true;

  const scriptEl = document.currentScript || document.querySelector('script[src*="leonidich-widget"]');
  const API_URL = ((scriptEl && scriptEl.getAttribute("data-api-url")) || "https://chat.gros-group.ru").replace(/\/+$/, "");

  const STORAGE_KEY_SESSION = "leonidich_web_sid_v1";
  const STORAGE_KEY_HISTORY = "leonidich_web_hist_v1";
  const MAX_LOCAL_HISTORY = 12;

  const WELCOME_TEXT =
    "Здравствуйте! Я Леонидыч, онлайн-консультант ООО «ГРОСГРУПП». " +
    "Коротко подскажу по промышленной вентиляции, аспирации и пылеудалению. Чем помочь?";

  const STARTER_CHIPS = [
    { label: "Вентиляция в цех", action: "ask", text: "Какая вентиляция обычно нужна в производственный цех?" },
    { label: "Что такое аспирация?", action: "ask", text: "Что такое промышленная аспирация и чем она отличается от обычной вытяжки?" },
    { label: "Как начать проект?", action: "ask", text: "С чего начать заказ вентиляции и какие данные нужны от объекта?" },
    { label: "Оставить заявку", action: "lead" }
  ];

  function getSessionId() {
    try {
      let sid = sessionStorage.getItem(STORAGE_KEY_SESSION);
      if (!sid) {
        sid = "lw_" + Math.random().toString(36).slice(2) + "_" + Date.now().toString(36);
        sessionStorage.setItem(STORAGE_KEY_SESSION, sid);
      }
      return sid;
    } catch (_) {
      return "lw_" + Date.now().toString(36);
    }
  }

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY_HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-MAX_LOCAL_HISTORY);
    } catch (_) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      sessionStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(list.slice(-MAX_LOCAL_HISTORY)));
    } catch (_) {}
  }

  function openSitePdnModal(kind) {
    const linkId = kind === "policy" ? "link-policy" : "link-consent";
    const modalId = kind === "policy" ? "modal-policy" : "modal-consent";
    const btn = document.getElementById(linkId);
    if (btn && typeof btn.click === "function") {
      btn.click();
      return;
    }
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add("active");
      document.body.style.overflow = "hidden";
      return;
    }
    const contact = document.getElementById("contact");
    if (contact && typeof contact.scrollIntoView === "function") {
      contact.scrollIntoView({ behavior: "smooth" });
    }
  }

  const host = document.createElement("div");
  host.id = "leonidich-widget-host";
  host.style.cssText = "position:fixed;bottom:0;right:0;z-index:9500;font-family:'SN Pro',system-ui,-apple-system,sans-serif;";
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  const styles = document.createElement("style");
  styles.textContent = `
    :host {
      --lw-bg: #0D0D0D;
      --lw-bg2: #161616;
      --lw-card: #1A1A1A;
      --lw-border: #262626;
      --lw-accent: #FFBF00;
      --lw-accent-hover: #FFC805;
      --lw-text: #E5E5E5;
      --lw-text2: #A3A3A3;
      --lw-muted: #737373;
      --lw-danger: #EF4444;
      --lw-ok: #22C55E;
      font-family: 'SN Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      color: var(--lw-text);
      box-sizing: border-box;
    }
    *, *::before, *::after { box-sizing: border-box; }

    .lw-fab {
      position: fixed;
      right: 22px;
      bottom: 22px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 12px 18px;
      border-radius: 999px;
      border: 1px solid rgba(255, 191, 0, 0.45);
      background: linear-gradient(135deg, #1A1A1A 0%, #0D0D0D 100%);
      color: var(--lw-text);
      font-family: inherit;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.01em;
      cursor: pointer;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 191, 0, 0.14);
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .lw-fab:hover {
      transform: translateY(-2px);
      border-color: var(--lw-accent);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.75), 0 0 22px rgba(255, 191, 0, 0.22);
    }
    .lw-fab-icon {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: var(--lw-accent);
      color: #0D0D0D;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .lw-fab.hidden { display: none; }

    .lw-drawer {
      position: fixed;
      right: 22px;
      bottom: 22px;
      width: 380px;
      max-width: calc(100vw - 24px);
      height: 580px;
      max-height: calc(100vh - 36px);
      background: var(--lw-bg);
      border: 1px solid var(--lw-border);
      border-radius: 18px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 191, 0, 0.08);
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .lw-drawer.open { display: flex; }

    .lw-header {
      background: var(--lw-bg2);
      border-bottom: 1px solid var(--lw-border);
      padding: 13px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .lw-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .lw-avatar {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--lw-accent);
      color: #0D0D0D;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .lw-title {
      font-size: 14px;
      font-weight: 700;
      color: var(--lw-text);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .lw-subtitle {
      font-size: 11px;
      color: var(--lw-text2);
      line-height: 1.2;
      margin-top: 2px;
    }
    .lw-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .lw-lead-toggle {
      border: 1px solid rgba(255, 191, 0, 0.45);
      background: rgba(255, 191, 0, 0.1);
      color: var(--lw-accent);
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .lw-lead-toggle:hover, .lw-lead-toggle.active {
      background: var(--lw-accent);
      color: #0D0D0D;
    }
    .lw-close {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid var(--lw-border);
      background: var(--lw-card);
      color: var(--lw-text2);
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .lw-close:hover { color: var(--lw-text); border-color: #3a3a3a; }

    .lw-body {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: var(--lw-bg);
    }
    .lw-body::-webkit-scrollbar { width: 5px; }
    .lw-body::-webkit-scrollbar-thumb { background: #2d2d2d; border-radius: 4px; }

    .lw-msg {
      max-width: 86%;
      padding: 10px 13px;
      border-radius: 14px;
      font-size: 13.5px;
      line-height: 1.48;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .lw-msg.assistant {
      align-self: flex-start;
      background: var(--lw-card);
      border: 1px solid var(--lw-border);
      color: var(--lw-text);
      border-bottom-left-radius: 4px;
    }
    .lw-msg.user {
      align-self: flex-end;
      background: var(--lw-accent);
      color: #0D0D0D;
      font-weight: 500;
      border-bottom-right-radius: 4px;
    }
    .lw-msg.system-ok {
      align-self: center;
      max-width: 95%;
      background: rgba(34, 197, 94, 0.12);
      border: 1px solid rgba(34, 197, 94, 0.35);
      color: #bbf7d0;
      font-size: 12.5px;
      text-align: center;
    }
    .lw-msg.system-err {
      align-self: flex-start;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.35);
      color: #fecaca;
      font-size: 12.5px;
    }

    .lw-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 2px;
    }
    .lw-chip {
      border: 1px solid var(--lw-border);
      background: var(--lw-bg2);
      color: var(--lw-text);
      font-family: inherit;
      font-size: 12px;
      padding: 6px 10px;
      border-radius: 999px;
      cursor: pointer;
      transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
    }
    .lw-chip:hover {
      border-color: var(--lw-accent);
      color: var(--lw-accent);
      background: rgba(255, 191, 0, 0.06);
    }

    .lw-typing {
      align-self: flex-start;
      background: var(--lw-card);
      border: 1px solid var(--lw-border);
      color: var(--lw-text2);
      font-size: 12.5px;
      padding: 8px 12px;
      border-radius: 12px;
    }

    .lw-input-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      background: var(--lw-bg2);
      border-top: 1px solid var(--lw-border);
    }
    .lw-input {
      flex: 1;
      background: var(--lw-card);
      border: 1px solid var(--lw-border);
      border-radius: 10px;
      padding: 9px 12px;
      color: var(--lw-text);
      font-family: inherit;
      font-size: 13.5px;
      outline: none;
    }
    .lw-input:focus { border-color: var(--lw-accent); }
    .lw-input::placeholder { color: var(--lw-muted); }

    .lw-send {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      border: none;
      background: var(--lw-accent);
      color: #0D0D0D;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background 0.15s ease, opacity 0.15s ease;
    }
    .lw-send:hover { background: var(--lw-accent-hover); }
    .lw-send:disabled { opacity: 0.45; cursor: not-allowed; }

    .lw-footer-note {
      text-align: center;
      font-size: 10.5px;
      color: var(--lw-muted);
      padding: 5px 10px 8px;
      background: var(--lw-bg2);
    }

    /* Lead form view */
    .lw-lead-view {
      display: none;
      flex: 1;
      overflow-y: auto;
      padding: 12px 14px;
      flex-direction: column;
      gap: 7px;
      background: var(--lw-bg);
    }
    .lw-lead-view::-webkit-scrollbar { width: 5px; }
    .lw-lead-view::-webkit-scrollbar-thumb { background: #2d2d2d; border-radius: 4px; }
    .lw-lead-view.active { display: flex; }
    .lw-lead-title {
      font-size: 15px;
      font-weight: 700;
      color: var(--lw-text);
    }
    .lw-lead-desc {
      font-size: 12.5px;
      color: var(--lw-text2);
      line-height: 1.45;
      margin-bottom: 4px;
    }
    .lw-field { display: flex; flex-direction: column; gap: 4px; }
    .lw-field label { font-size: 12px; color: var(--lw-text2); }
    .lw-field input, .lw-field textarea {
      width: 100%;
      background: var(--lw-card);
      border: 1px solid var(--lw-border);
      border-radius: 9px;
      padding: 7px 10px;
      color: var(--lw-text);
      font-family: inherit;
      font-size: 13px;
      outline: none;
    }
    .lw-field textarea { min-height: 50px; resize: vertical; }
    .lw-field input:focus, .lw-field textarea:focus { border-color: var(--lw-accent); }
    .lw-hp { position: absolute; left: -9999px; opacity: 0; pointer-events: none; }

    .lw-consent {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 11.5px;
      color: var(--lw-text2);
      line-height: 1.45;
      margin-top: 2px;
    }
    .lw-consent input[type="checkbox"] {
      margin-top: 2px;
      accent-color: var(--lw-accent);
      cursor: pointer;
    }
    .lw-link-btn {
      background: none;
      border: none;
      padding: 0;
      color: var(--lw-accent);
      text-decoration: underline;
      font-family: inherit;
      font-size: inherit;
      cursor: pointer;
    }
    .lw-lead-err {
      font-size: 12px;
      color: #fca5a5;
      min-height: 0;
    }
    .lw-submit-btn {
      width: 100%;
      padding: 9px 14px;
      border-radius: 10px;
      border: none;
      background: var(--lw-accent);
      color: #0D0D0D;
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .lw-submit-btn:hover { background: var(--lw-accent-hover); }
    .lw-submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .lw-back-btn {
      width: 100%;
      padding: 8px 12px;
      border-radius: 10px;
      border: 1px solid var(--lw-border);
      background: transparent;
      color: var(--lw-text2);
      font-family: inherit;
      font-size: 12.5px;
      cursor: pointer;
    }
    .lw-back-btn:hover { color: var(--lw-text); border-color: #3a3a3a; }

    @media (max-width: 480px) {
      .lw-fab {
        right: 14px;
        bottom: 14px;
        padding: 10px 14px;
        font-size: 13px;
      }
      .lw-drawer {
        right: 0;
        bottom: 0;
        width: 100vw;
        max-width: 100vw;
        height: 85vh;
        max-height: 85vh;
        border-radius: 18px 18px 0 0;
        border-left: none;
        border-right: none;
        border-bottom: none;
      }
    }
  `;
  shadow.appendChild(styles);

  // Build DOM safely
  const root = document.createElement("div");
  root.innerHTML = `
    <button type="button" class="lw-fab" aria-label="Открыть чат с Леонидычем">
      <span class="lw-fab-icon" aria-hidden="true">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
      </span>
      <span>Спросить Леонидыча</span>
    </button>

    <section class="lw-drawer" role="dialog" aria-label="Чат с онлайн-консультантом Леонидычем">
      <header class="lw-header">
        <div class="lw-brand">
          <div class="lw-avatar" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
            </svg>
          </div>
          <div style="min-width:0">
            <div class="lw-title">Леонидыч • ГРОСГРУПП</div>
            <div class="lw-subtitle">Онлайн-консультант по вентиляции</div>
          </div>
        </div>
        <div class="lw-header-actions">
          <button type="button" class="lw-lead-toggle">Заявка</button>
          <button type="button" class="lw-close" aria-label="Закрыть чат">&times;</button>
        </div>
      </header>

      <div class="lw-body" id="lw-chat-body"></div>

      <form class="lw-input-bar" id="lw-chat-form" autocomplete="off">
        <input type="text" class="lw-input" id="lw-chat-input" maxlength="500" placeholder="Задайте вопрос по вентиляции..." aria-label="Сообщение" />
        <button type="submit" class="lw-send" id="lw-send-btn" aria-label="Отправить">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </form>

      <form class="lw-lead-view" id="lw-lead-form" novalidate>
        <div class="lw-lead-title">Оставить заявку инженеру</div>
        <div class="lw-lead-desc">Укажите контакты — передадим переписку инженеру ООО «ГРОСГРУПП» для точного расчёта и КП.</div>
        <input type="text" name="website_hp" class="lw-hp" tabindex="-1" autocomplete="off" />
        <div class="lw-field">
          <label for="lw-name">Ваше имя</label>
          <input id="lw-name" name="name" type="text" maxlength="120" placeholder="Например, Алексей" />
        </div>
        <div class="lw-field">
          <label for="lw-phone">Телефон *</label>
          <input id="lw-phone" name="phone" type="tel" maxlength="40" required placeholder="+7 (9__) ___-__-__" />
        </div>
        <div class="lw-field">
          <label for="lw-email">Email (необязательно)</label>
          <input id="lw-email" name="email" type="email" maxlength="120" placeholder="company@mail.ru" />
        </div>
        <div class="lw-field">
          <label for="lw-comment">Коротко об объекте или задаче</label>
          <textarea id="lw-comment" name="comment" maxlength="1000" placeholder="Цех, площадь, тип станков или задача..."></textarea>
        </div>
        <div class="lw-consent">
          <input type="checkbox" id="lw-consent-cb" />
          <label for="lw-consent-cb">
            Я принимаю
            <button type="button" class="lw-link-btn" id="lw-pdn-policy">положение</button>
            и даю
            <button type="button" class="lw-link-btn" id="lw-pdn-consent">согласие</button>
            на обработку персональных данных.
          </label>
        </div>
        <div class="lw-lead-err" id="lw-lead-err" role="alert"></div>
        <button type="submit" class="lw-submit-btn" id="lw-lead-submit">Отправить заявку</button>
        <button type="button" class="lw-back-btn" id="lw-lead-back">Вернуться в чат</button>
      </form>

      <div class="lw-footer-note">Краткая консультация • Точный расчёт после заявки</div>
    </section>
  `;
  shadow.appendChild(root);

  const fab = shadow.querySelector(".lw-fab");
  const drawer = shadow.querySelector(".lw-drawer");
  const closeBtn = shadow.querySelector(".lw-close");
  const leadToggleBtn = shadow.querySelector(".lw-lead-toggle");
  const chatBody = shadow.getElementById("lw-chat-body");
  const chatForm = shadow.getElementById("lw-chat-form");
  const chatInput = shadow.getElementById("lw-chat-input");
  const sendBtn = shadow.getElementById("lw-send-btn");
  const leadForm = shadow.getElementById("lw-lead-form");
  const leadErr = shadow.getElementById("lw-lead-err");
  const leadSubmit = shadow.getElementById("lw-lead-submit");
  const leadBack = shadow.getElementById("lw-lead-back");
  const consentCb = shadow.getElementById("lw-consent-cb");
  const pdnPolicyBtn = shadow.getElementById("lw-pdn-policy");
  const pdnConsentBtn = shadow.getElementById("lw-pdn-consent");

  const sessionId = getSessionId();
  let history = loadHistory();
  let isBusy = false;
  let isLeadMode = false;

  function appendBubble(cls, text) {
    const el = document.createElement("div");
    el.className = "lw-msg " + cls;
    el.textContent = text;
    chatBody.appendChild(el);
    chatBody.scrollTop = chatBody.scrollHeight;
    return el;
  }

  function renderChat() {
    chatBody.innerHTML = "";
    appendBubble("assistant", WELCOME_TEXT);
    for (const m of history) {
      appendBubble(m.role === "user" ? "user" : "assistant", m.content);
    }
    if (history.length === 0) {
      const chipsWrap = document.createElement("div");
      chipsWrap.className = "lw-chips";
      for (const ch of STARTER_CHIPS) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "lw-chip";
        b.textContent = ch.label;
        b.addEventListener("click", () => {
          if (ch.action === "lead") {
            setLeadMode(true);
          } else {
            sendUserMessage(ch.text);
          }
        });
        chipsWrap.appendChild(b);
      }
      chatBody.appendChild(chipsWrap);
    }
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  function setOpen(open) {
    drawer.classList.toggle("open", open);
    fab.classList.toggle("hidden", open);
    if (open && !isLeadMode) {
      setTimeout(() => chatInput.focus(), 50);
    }
  }

  function setLeadMode(active) {
    isLeadMode = active;
    leadToggleBtn.classList.toggle("active", active);
    leadToggleBtn.textContent = active ? "Чат" : "Заявка";
    chatBody.style.display = active ? "none" : "flex";
    chatForm.style.display = active ? "none" : "flex";
    leadForm.classList.toggle("active", active);
    leadErr.textContent = "";
  }

  async function sendUserMessage(rawText) {
    const text = (rawText || "").trim().slice(0, 500);
    if (!text || isBusy) return;
    isBusy = true;
    sendBtn.disabled = true;
    chatInput.value = "";

    history.push({ role: "user", content: text });
    saveHistory(history);
    renderChat();

    const typing = document.createElement("div");
    typing.className = "lw-typing";
    typing.textContent = "Леонидыч печатает…";
    chatBody.appendChild(typing);
    chatBody.scrollTop = chatBody.scrollHeight;

    try {
      const resp = await fetch(API_URL + "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          messages: history.slice(-8)
        })
      });
      const data = await resp.json().catch(() => ({}));
      typing.remove();

      if (!resp.ok || !data.reply) {
        appendBubble(
          "system-err",
          data.detail || "Консультант временно недоступен. Нажмите «Заявка» или позвоните +7 (961) 125-55-50."
        );
      } else {
        history.push({ role: "assistant", content: String(data.reply) });
        saveHistory(history);
        appendBubble("assistant", String(data.reply));
      }
    } catch (_) {
      typing.remove();
      appendBubble(
        "system-err",
        "Не удалось связаться с сервером чата. Оставьте заявку на сайте или позвоните +7 (961) 125-55-50."
      );
    } finally {
      isBusy = false;
      sendBtn.disabled = false;
      chatInput.focus();
    }
  }

  fab.addEventListener("click", () => setOpen(true));
  closeBtn.addEventListener("click", () => setOpen(false));
  leadToggleBtn.addEventListener("click", () => setLeadMode(!isLeadMode));
  leadBack.addEventListener("click", () => setLeadMode(false));

  pdnPolicyBtn.addEventListener("click", (e) => {
    e.preventDefault();
    openSitePdnModal("policy");
  });
  pdnConsentBtn.addEventListener("click", (e) => {
    e.preventDefault();
    openSitePdnModal("consent");
  });

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendUserMessage(chatInput.value);
  });

  leadForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    leadErr.textContent = "";

    const fd = new FormData(leadForm);
    const phone = String(fd.get("phone") || "").trim();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7) {
      leadErr.textContent = "Укажите корректный номер телефона (минимум 7 цифр).";
      return;
    }
    if (!consentCb.checked) {
      leadErr.textContent = "Отметьте согласие на обработку персональных данных.";
      return;
    }

    leadSubmit.disabled = true;
    leadSubmit.textContent = "Отправка…";

    try {
      const resp = await fetch(API_URL + "/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(fd.get("name") || "").trim(),
          phone: phone,
          email: String(fd.get("email") || "").trim(),
          comment: String(fd.get("comment") || "").trim(),
          consent: true,
          session_id: sessionId,
          messages: history.slice(-6),
          website_hp: String(fd.get("website_hp") || "")
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        leadErr.textContent = data.detail || "Не удалось отправить заявку. Попробуйте позже.";
        return;
      }
      leadForm.reset();
      setLeadMode(false);
      appendBubble(
        "system-ok",
        data.message || "Спасибо! Заявка отправлена, инженер ООО «ГРОСГРУПП» свяжется с вами."
      );
    } catch (_) {
      leadErr.textContent = "Ошибка сети. Позвоните нам: +7 (961) 125-55-50.";
    } finally {
      leadSubmit.disabled = false;
      leadSubmit.textContent = "Отправить заявку";
    }
  });

  renderChat();

  // Optional preview helper for visual QA (does not change default behavior)
  try {
    const params = new URLSearchParams(window.location.search);
    const preview = params.get("leonidich_preview");
    if (preview === "open") {
      setOpen(true);
    } else if (preview === "lead") {
      setOpen(true);
      setLeadMode(true);
    }
  } catch (_) {}
})();
