/**
 * TechGear - Shared Auth UI Enhancements
 * Handles password visibility toggles, Caps Lock indicators,
 * password strength feedback, and button loading states.
 */
(function initAuthUiModule() {
  const EYE_OPEN_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  `;

  const EYE_CLOSED_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/>
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>
      <line x1="2" y1="2" x2="22" y2="22"/>
    </svg>
  `;

  /**
   * Bind show/hide toggle buttons referencing input IDs via data-toggle-password.
   */
  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      const targetId = btn.getAttribute('data-toggle-password');
      const input = document.getElementById(targetId);
      if (!input) return;

      btn.innerHTML = EYE_OPEN_SVG;
      btn.addEventListener('click', () => {
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.innerHTML = isHidden ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
        btn.setAttribute('aria-label', isHidden ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        btn.setAttribute('aria-pressed', String(isHidden));
        input.focus({ preventScroll: true });
      });
    });
  }

  /**
   * Show subtle Caps Lock reminder on password fields when Caps Lock is active.
   */
  function initCapsLockWarnings() {
    document.querySelectorAll('[data-capslock-target]').forEach((input) => {
      const hintId = input.getAttribute('data-capslock-target');
      const hintEl = document.getElementById(hintId);
      if (!hintEl) return;

      const updateCapsWarning = (event) => {
        if (typeof event.getModifierState !== 'function') return;
        const capsOn = event.getModifierState('CapsLock');
        hintEl.hidden = !capsOn;
      };

      input.addEventListener('keydown', updateCapsWarning);
      input.addEventListener('keyup', updateCapsWarning);
      input.addEventListener('blur', () => {
        hintEl.hidden = true;
      });
    });
  }

  /**
   * Score password strength from 0 to 4 and return UI level metadata.
   */
  function evaluatePasswordStrength(password) {
    if (!password) {
      return { score: 0, label: 'Tối thiểu 6 ký tự', tone: '' };
    }

    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 8 && /[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;

    const levels = [
      { score: 1, label: 'Yếu — nên thêm chữ hoa hoặc số', tone: 'weak' },
      { score: 2, label: 'Trung bình — đủ dùng cơ bản', tone: 'fair' },
      { score: 3, label: 'Khá mạnh — bảo mật tốt', tone: 'good' },
      { score: 4, label: 'Rất mạnh — an toàn cao', tone: 'strong' }
    ];

    const clamped = Math.max(1, Math.min(4, score));
    return levels[clamped - 1];
  }

  /**
   * Toggle submit button loading spinner while preserving inner label markup.
   */
  function setButtonLoading(button, isLoading, text) {
    if (!button) return;
    button.disabled = Boolean(isLoading);
    button.classList.toggle('is-loading', Boolean(isLoading));
    button.setAttribute('aria-busy', String(Boolean(isLoading)));
    const labelEl = button.querySelector('.auth-btn-text');
    if (labelEl && text) {
      labelEl.textContent = text;
    } else if (text) {
      button.textContent = text;
    }
  }

  /* ------------------------------------------------------------------------
     Trạng thái lỗi theo từng ô nhập (viền đỏ + thông báo bên dưới)
     Quy ước markup: <div class="ta-field"> ... <input id="X"> ... <p id="X-error" class="ta-field-error" hidden>
     ------------------------------------------------------------------------ */
  function getErrorEl(input) {
    return input ? document.getElementById(`${input.id}-error`) : null;
  }

  function setFieldError(input, message) {
    if (!input) return;
    const field = input.closest('.ta-field');
    if (field) field.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    const errorEl = getErrorEl(input);
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
  }

  function clearFieldError(input) {
    if (!input) return;
    const field = input.closest('.ta-field');
    if (field) field.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
    const errorEl = getErrorEl(input);
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function clearFormErrors(form) {
    if (!form) return;
    form.querySelectorAll('input').forEach(clearFieldError);
  }

  /**
   * Tự xóa lỗi của ô khi người dùng nhập lại (và ẩn thông báo chung nếu có).
   */
  function bindAutoClear(form, alertEl) {
    if (!form) return;
    form.querySelectorAll('input').forEach((input) => {
      input.addEventListener('input', () => {
        clearFieldError(input);
        if (alertEl && alertEl.dataset.tone === 'error') hideFormAlert(alertEl);
      });
    });
  }

  /**
   * Focus vào ô lỗi đầu tiên của form.
   */
  function focusFirstInvalid(form) {
    const first = form && form.querySelector('[aria-invalid="true"]');
    if (first) first.focus();
  }

  /* ------------------------------------------------------------------------
     Thông báo chung của form (lỗi máy chủ / thành công)
     ------------------------------------------------------------------------ */
  const ALERT_ICONS = {
    error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
  };

  function showFormAlert(alertEl, message, tone = 'error') {
    if (!alertEl) return;
    const safeTone = ALERT_ICONS[tone] ? tone : 'info';
    alertEl.className = `ta-alert ta-alert--${safeTone}`;
    alertEl.dataset.tone = safeTone;
    alertEl.innerHTML = `${ALERT_ICONS[safeTone]}<span class="ta-alert-text"></span>`;
    alertEl.querySelector('.ta-alert-text').textContent = message;
    alertEl.hidden = false;
  }

  function hideFormAlert(alertEl) {
    if (!alertEl) return;
    alertEl.hidden = true;
    alertEl.textContent = '';
    delete alertEl.dataset.tone;
  }

  /* ------------------------------------------------------------------------
     Độ mạnh mật khẩu & khớp xác nhận (dùng cho trang đặt lại mật khẩu)
     <input data-strength-meter="meterId">  ;  <input data-match-with="pwdId" data-match-hint="hintId">
     ------------------------------------------------------------------------ */
  function initGenericPasswordFeedback() {
    document.querySelectorAll('[data-strength-meter]').forEach((input) => {
      const meter = document.getElementById(input.getAttribute('data-strength-meter'));
      if (!meter) return;
      const label = meter.querySelector('.ta-strength-label');
      const update = () => {
        const result = evaluatePasswordStrength(input.value);
        meter.dataset.level = result.tone || 'idle';
        meter.querySelectorAll('.ta-strength-bar').forEach((bar, index) => {
          bar.classList.toggle('is-active', index < result.score);
        });
        if (label) label.textContent = result.label;
      };
      input.addEventListener('input', update);
      update();
    });

    document.querySelectorAll('[data-match-with]').forEach((confirmInput) => {
      const pwdInput = document.getElementById(confirmInput.getAttribute('data-match-with'));
      const hint = document.getElementById(confirmInput.getAttribute('data-match-hint'));
      if (!pwdInput || !hint) return;
      const update = () => {
        if (!confirmInput.value) {
          hint.hidden = true;
          return;
        }
        const matches = confirmInput.value === pwdInput.value;
        hint.hidden = false;
        hint.className = `ta-match-hint ${matches ? 'is-match' : 'is-mismatch'}`;
        hint.textContent = matches ? 'Mật khẩu xác nhận trùng khớp' : 'Mật khẩu xác nhận chưa khớp';
      };
      pwdInput.addEventListener('input', update);
      confirmInput.addEventListener('input', update);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPasswordToggles();
    initCapsLockWarnings();
    initGenericPasswordFeedback();
  });

  window.AuthUI = {
    setButtonLoading,
    setFieldError,
    clearFieldError,
    clearFormErrors,
    bindAutoClear,
    focusFirstInvalid,
    showFormAlert,
    hideFormAlert,
    evaluatePasswordStrength
  };
})();
