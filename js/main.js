/* ========================================
   Chiri — Main Script
   ======================================== */

document.addEventListener('DOMContentLoaded', function () {
  initThemeToggle();
  highlightActiveNav();
  initCopyButtons();
  initCodeExpand();
});

/* --- Theme Toggle --- */
function initThemeToggle() {
  const toggle = document.querySelector('.theme-toggle');
  if (!toggle) return;

  // Restore saved theme
  const savedTheme = localStorage.getItem('chiri-theme');
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
  } else {
    // Check system preference
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (prefersDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }

  updateToggleIcon(toggle);

  toggle.addEventListener('click', function () {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('chiri-theme', next);
    updateToggleIcon(toggle);
  });
}

function updateToggleIcon(toggle) {
  const theme = document.documentElement.getAttribute('data-theme');
  toggle.textContent = theme === 'dark' ? '☀' : '☽';
}

/* --- Copy Code Button --- */
function initCopyButtons() {
  var buttons = document.querySelectorAll('.copy-btn');
  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-target');
      var codeEl = document.getElementById(targetId);
      if (!codeEl) return;

      var text = codeEl.textContent;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showCopied(btn);
        });
      } else {
        // Fallback for older browsers
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showCopied(btn);
      }
    });
  });
}

function showCopied(btn) {
  var orig = btn.textContent;
  btn.textContent = 'Copied!';
  btn.classList.add('copied');
  setTimeout(function () {
    btn.textContent = orig;
    btn.classList.remove('copied');
  }, 1800);
}

/* --- Code Expand / Collapse (all logic in JS) --- */
function initCodeExpand() {
  var wraps = document.querySelectorAll('.code-block-wrap');
  var collapsedClass = 'is-collapsed';

  for (var w = 0; w < wraps.length; w++) {
    var wrap = wraps[w];
    var lines = parseInt(wrap.getAttribute('data-lines')) || 0;
    var body = wrap.querySelector('.code-block-body');
    var btn = wrap.querySelector('.code-expand-btn');
    var fade = wrap.querySelector('.code-fade');
    if (lines <= 5 || !body || !btn) continue;

    // Collapse on load
    body.classList.add(collapsedClass);
    body.style.maxHeight = '184px';
    if (fade) fade.style.display = 'block';

    btn.addEventListener('click', function () {
      var w = this.closest('.code-block-wrap');
      var b = w.querySelector('.code-block-body');
      var f = w.querySelector('.code-fade');
      var isCollapsed = b.classList.contains(collapsedClass);
      if (isCollapsed) {
        // Expand
        b.classList.remove(collapsedClass);
        b.style.maxHeight = b.scrollHeight + 'px';
        this.textContent = 'Show less ↑';
        if (f) f.style.display = 'none';
        setTimeout(function () { b.style.maxHeight = ''; }, 360);
      } else {
        // Collapse
        b.style.maxHeight = b.scrollHeight + 'px';
        requestAnimationFrame(function () {
          b.classList.add(collapsedClass);
          b.style.maxHeight = '184px';
          if (f) f.style.display = 'block';
        });
        this.textContent = 'Show more ↓';
      }
    });
  }
}

/* --- Active Nav Highlight --- */
function highlightActiveNav() {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.nav a');

  navLinks.forEach(function (link) {
    const href = link.getAttribute('href');
    if (href === '/') {
      if (currentPath === '/' || currentPath.endsWith('/index.html')) {
        link.classList.add('active');
      }
    } else if (currentPath.includes(href)) {
      link.classList.add('active');
    }
  });
}
