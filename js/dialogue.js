/**
 * dialogue.js — 剧情对话系统（V1.1 3.2.1）
 * 全屏遮罩锁屏；打字机 22ms/字，点击跳过；选项点击 0.8s 淡出后回调。
 */
(function (global) {
  'use strict';

  const el = {
    root: document.getElementById('dialogue'),
    speaker: document.getElementById('dlg-speaker-name'),
    text: document.getElementById('dlg-text'),
    choices: document.getElementById('dlg-choices'),
    box: document.querySelector('.dlg-box')
  };

  let typing = null;

  function typeText(node, text, done) {
    clearInterval(typing);
    let i = 0;
    node.textContent = '';
    typing = setInterval(function () {
      node.textContent = text.slice(0, ++i);
      if (i >= text.length) { clearInterval(typing); typing = null; if (done) done(); }
    }, 22); // V1.1：22 毫秒每字
  }

  function fadeThen(cb) {
    if (!el.box) return cb();
    el.box.style.transition = 'opacity .8s, transform .8s';
    el.box.style.opacity = '0';
    el.box.style.transform = 'translateY(16px)';
    setTimeout(function () {
      cb();
      if (el.box) { el.box.style.transition = ''; el.box.style.opacity = ''; el.box.style.transform = ''; }
    }, 800);
  }

  /**
   * show({ speaker, lines[], choices:[{label,value}], onChoice, onEnd })
   */
  function show(opts) {
    const speaker = opts.speaker || '管理局专员';
    const lines = Array.isArray(opts.lines) ? opts.lines.slice() : [opts.lines];
    const choices = opts.choices || null;
    el.speaker.textContent = speaker;
    el.choices.innerHTML = '';
    el.root.classList.remove('hidden');
    global.UI && global.UI.setLocked(true);

    let idx = 0;
    function next() {
      if (idx < lines.length) {
        const line = lines[idx++];
        typeText(el.text, line, function () {
          if (idx < lines.length) {
            const cont = document.createElement('div');
            cont.className = 'dlg-close';
            cont.innerHTML = '<button>继续 ▸</button>';
            el.choices.appendChild(cont);
            cont.querySelector('button').onclick = function () { el.choices.innerHTML = ''; next(); };
          } else finish();
        });
      }
    }

    function finish() {
      if (choices && choices.length) {
        el.choices.innerHTML = '';
        choices.forEach(function (c, i) {
          const b = document.createElement('button');
          b.className = 'choice-btn';
          b.innerHTML = '<span class="k">' + (i + 1) + '</span>' + c.label;
          b.onclick = function () {
            fadeThen(function () {
              hide();
              if (opts.onChoice) opts.onChoice(c.value);
            });
          };
          el.choices.appendChild(b);
        });
      } else {
        const wrap = document.createElement('div');
        wrap.className = 'dlg-close';
        wrap.innerHTML = '<button>知道了</button>';
        el.choices.appendChild(wrap);
        wrap.querySelector('button').onclick = function () {
          fadeThen(function () { hide(); if (opts.onEnd) opts.onEnd(); });
        };
      }
    }

    el.text.onclick = function () {
      if (typing) {
        clearInterval(typing); typing = null;
        el.text.textContent = lines[idx - 1];
      }
    };
    next();
  }

  function hide() {
    clearInterval(typing); typing = null;
    el.root.classList.add('hidden');
    global.UI && global.UI.setLocked(false);
  }

  global.Dialogue = { show, hide };
})(window);
