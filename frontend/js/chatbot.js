/**
 * TechGear - AI Computer Assistant Chatbot Widget
 */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const STORAGE_KEY = 'techgear_ai_chat_history_v1';
  const MAX_HISTORY_ITEMS = 20;

  const TechGearChatbot = {
    isOpen: false,
    isSending: false,
    messages: [],

    getDefaultGreeting() {
      return {
        role: 'assistant',
        content:
          'Xin chào! Mình là **Trợ lý AI TechGear**. Bạn có thể hỏi mình về cấu hình **Laptop, PC Gaming, CPU, VGA, RAM, SSD, Màn hình** hoặc nhờ gợi ý máy theo ngân sách nhé!',
        recommendations: []
      };
    },

    loadHistory() {
      try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.messages = parsed.slice(-MAX_HISTORY_ITEMS);
            return;
          }
        }
      } catch (e) {}
      this.messages = [this.getDefaultGreeting()];
    },

    saveHistory() {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.messages.slice(-MAX_HISTORY_ITEMS)));
      } catch (e) {}
    },

    getCurrentProductId() {
      if (!window.location.pathname.endsWith('product-detail.html')) return null;
      const params = new URLSearchParams(window.location.search);
      return params.get('id') || null;
    },

    escapeText(value) {
      if (window.App && typeof window.App.escapeHTML === 'function') {
        return window.App.escapeHTML(value);
      }
      return String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[ch]);
    },

    formatPrice(amount) {
      if (window.App && typeof window.App.formatVND === 'function') {
        return window.App.formatVND(amount);
      }
      return `${new Intl.NumberFormat('vi-VN').format(Number(amount || 0))} ₫`;
    },

    formatReplyHtml(text) {
      const escaped = this.escapeText(text);
      return escaped
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/_(.+?)_/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
    },

    getQuickPrompts() {
      const prompts = [];
      if (this.getCurrentProductId()) {
        prompts.push('Đánh giá cấu hình sản phẩm này');
      }
      prompts.push(
        'Laptop văn phòng tầm 17 triệu',
        'PC Gaming chơi game nặng',
        'So sánh i9-14900K và Ryzen 7 7800X3D',
        'Tư vấn màn hình 165Hz vs 120Hz'
      );
      return prompts.slice(0, 4);
    },

    mount() {
      if (document.getElementById('techgear-chatbot-root')) return;

      this.loadHistory();

      const root = document.createElement('div');
      root.id = 'techgear-chatbot-root';
      root.className = 'ai-chatbot-root';
      root.innerHTML = `
        <button type="button" class="ai-chat-fab" id="ai-chat-toggle" aria-label="Mở Trợ lý AI TechGear" aria-expanded="false">
          <span class="ai-chat-fab-icon" aria-hidden="true">🤖</span>
          <span class="ai-chat-fab-label">Hỏi AI máy tính</span>
        </button>

        <section class="ai-chat-panel" id="ai-chat-panel" aria-label="Trợ lý AI TechGear" hidden>
          <header class="ai-chat-header">
            <div class="ai-chat-header-info">
              <div class="ai-chat-avatar" aria-hidden="true">🤖</div>
              <div>
                <div class="ai-chat-title">Trợ lý AI TechGear</div>
                <div class="ai-chat-subtitle">
                  <span class="ai-chat-status-dot"></span>
                  Tư vấn Laptop, PC &amp; Linh kiện
                </div>
              </div>
            </div>
            <div class="ai-chat-header-actions">
              <button type="button" class="ai-chat-icon-btn" id="ai-chat-reset" title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới">↺</button>
              <button type="button" class="ai-chat-icon-btn" id="ai-chat-close" title="Thu gọn" aria-label="Đóng khung chat">&times;</button>
            </div>
          </header>

          <div class="ai-chat-messages" id="ai-chat-messages"></div>

          <div class="ai-chat-suggestions" id="ai-chat-suggestions"></div>

          <form class="ai-chat-input-bar" id="ai-chat-form">
            <input
              type="text"
              id="ai-chat-input"
              class="ai-chat-input"
              placeholder="Hỏi về cấu hình, tầm giá, linh kiện..."
              maxlength="1000"
              autocomplete="off"
            >
            <button type="submit" class="btn btn-primary btn-sm ai-chat-send-btn" id="ai-chat-send">
              Gửi
            </button>
          </form>
        </section>
      `;

      document.body.appendChild(root);
      this.renderSuggestions();
      this.renderMessages();
      this.bindEvents();
    },

    renderSuggestions(customPrompts) {
      const container = document.getElementById('ai-chat-suggestions');
      if (!container) return;

      const prompts = Array.isArray(customPrompts) && customPrompts.length > 0
        ? customPrompts.slice(0, 4)
        : this.getQuickPrompts();
      container.innerHTML = prompts
        .map(prompt => `<button type="button" class="ai-chat-chip" data-chat-prompt="${this.escapeText(prompt)}">${this.escapeText(prompt)}</button>`)
        .join('');
    },

    renderProductCardHtml(prod) {
      const id = encodeURIComponent(String(prod.id ?? ''));
      const name = this.escapeText(prod.name);
      const image = this.escapeText(prod.image || prod.fallbackImage || '');
      const price = this.formatPrice(prod.price);
      const inStock = Number(prod.stock || 0) > 0;

      return `
        <a href="product-detail.html?id=${id}" class="ai-chat-product-card">
          <img src="${image}" alt="${name}" class="ai-chat-product-thumb" loading="lazy">
          <div class="ai-chat-product-meta">
            <div class="ai-chat-product-name">${name}</div>
            <div class="ai-chat-product-bottom">
              <span class="ai-chat-product-price">${price}</span>
              <span class="ai-chat-product-stock ${inStock ? 'in-stock' : 'out-stock'}">${inStock ? 'Còn hàng' : 'Hết hàng'}</span>
            </div>
          </div>
        </a>
      `;
    },

    renderMessages() {
      const listEl = document.getElementById('ai-chat-messages');
      if (!listEl) return;

      const bubbles = this.messages.map(msg => {
        const isUser = msg.role === 'user';
        const recs = Array.isArray(msg.recommendations) ? msg.recommendations : [];
        const recsHtml = !isUser && recs.length > 0
          ? `<div class="ai-chat-product-list">${recs.map(r => this.renderProductCardHtml(r)).join('')}</div>`
          : '';

        return `
          <div class="ai-chat-msg ${isUser ? 'is-user' : 'is-assistant'}">
            <div class="ai-chat-bubble">
              <div class="ai-chat-text">${this.formatReplyHtml(msg.content)}</div>
              ${recsHtml}
            </div>
          </div>
        `;
      });

      if (this.isSending) {
        bubbles.push(`
          <div class="ai-chat-msg is-assistant">
            <div class="ai-chat-bubble ai-chat-typing">
              <span></span><span></span><span></span>
            </div>
          </div>
        `);
      }

      listEl.innerHTML = bubbles.join('');
      listEl.scrollTop = listEl.scrollHeight;
    },

    toggle(forceState) {
      const nextOpen = typeof forceState === 'boolean' ? forceState : !this.isOpen;
      this.isOpen = nextOpen;

      const panel = document.getElementById('ai-chat-panel');
      const toggleBtn = document.getElementById('ai-chat-toggle');
      if (!panel || !toggleBtn) return;

      panel.hidden = !nextOpen;
      toggleBtn.setAttribute('aria-expanded', String(nextOpen));
      toggleBtn.classList.toggle('is-open', nextOpen);

      if (nextOpen) {
        const listEl = document.getElementById('ai-chat-messages');
        if (listEl) listEl.scrollTop = listEl.scrollHeight;
        setTimeout(() => document.getElementById('ai-chat-input')?.focus(), 50);
      }
    },

    resetConversation() {
      this.messages = [this.getDefaultGreeting()];
      this.saveHistory();
      this.renderSuggestions();
      this.renderMessages();
    },

    async sendMessage(text) {
      const cleanText = String(text || '').trim();
      if (!cleanText || this.isSending) return;

      this.messages.push({ role: 'user', content: cleanText });
      this.saveHistory();
      this.isSending = true;
      this.renderMessages();

      const inputEl = document.getElementById('ai-chat-input');
      const sendBtn = document.getElementById('ai-chat-send');
      if (inputEl) inputEl.value = '';
      if (sendBtn) sendBtn.disabled = true;

      try {
        const historyPayload = this.messages
          .slice(-7, -1)
          .map(m => ({ role: m.role, content: m.content }));

        const res = await window.Api.askChatbot({
          message: cleanText,
          history: historyPayload,
          productId: this.getCurrentProductId()
        });

        this.messages.push({
          role: 'assistant',
          content: res.reply || 'Mình chưa nhận được phản hồi, bạn vui lòng thử lại nhé.',
          recommendations: Array.isArray(res.recommendations) ? res.recommendations : []
        });
        if (Array.isArray(res.suggestions) && res.suggestions.length > 0) {
          this.renderSuggestions(res.suggestions);
        }
      } catch (err) {
        this.messages.push({
          role: 'assistant',
          content: err.message || 'Hiện không kết nối được trợ lý AI. Bạn vui lòng thử lại sau giây lát.',
          recommendations: []
        });
      } finally {
        this.isSending = false;
        this.saveHistory();
        this.renderMessages();
        if (sendBtn) sendBtn.disabled = false;
        if (inputEl && this.isOpen) inputEl.focus();
      }
    },

    bindEvents() {
      const toggleBtn = document.getElementById('ai-chat-toggle');
      const closeBtn = document.getElementById('ai-chat-close');
      const resetBtn = document.getElementById('ai-chat-reset');
      const form = document.getElementById('ai-chat-form');
      const suggestions = document.getElementById('ai-chat-suggestions');

      toggleBtn?.addEventListener('click', () => this.toggle());
      closeBtn?.addEventListener('click', () => this.toggle(false));
      resetBtn?.addEventListener('click', () => this.resetConversation());

      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('ai-chat-input');
        this.sendMessage(input ? input.value : '');
      });

      suggestions?.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-chat-prompt]');
        if (!chip) return;
        const prompt = chip.getAttribute('data-chat-prompt') || '';
        this.sendMessage(prompt);
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.isOpen) {
          this.toggle(false);
        }
      });
    }
  };

  window.TechGearChatbot = TechGearChatbot;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => TechGearChatbot.mount());
  } else {
    TechGearChatbot.mount();
  }
})();
