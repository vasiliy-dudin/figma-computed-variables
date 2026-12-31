(function () {
  'use strict';

  var MODES = ['Light', 'Dark'];
  var COPIED_LABEL_MS = 2000;

  // ── Example as JSON text ──────────────────────────────────

  function tokenValue(token, options) {
    if (!options.multi || token.dark === undefined) return token.light;
    var value = {};
    value[MODES[0]] = token.light;
    value[MODES[1]] = token.dark;
    return value;
  }

  function buildToken(token, options) {
    var result = { $type: token.type, $value: tokenValue(token, options) };
    if (options.description && token.description) result.$description = token.description;
    if (token.scope && (options.scope || token.isScopeRequired)) result.$scope = token.scope;
    return result;
  }

  function buildJson(options) {
    var json = {};
    window.EXAMPLE_COLLECTIONS.forEach(function (collection) {
      var groups = json[collection.name] = {};
      collection.tokens.forEach(function (token) {
        var path = token.path.split('.');
        groups[path[0]] = groups[path[0]] || {};
        groups[path[0]][path[1]] = buildToken(token, options);
      });
    });
    return json;
  }

  function formatNode(node, indent) {
    if (typeof node !== 'object') return JSON.stringify(node);
    if (Array.isArray(node)) return '[' + node.map(function (item) { return JSON.stringify(item); }).join(', ') + ']';

    var inner = indent + '  ';
    var lines = Object.entries(node).map(function (entry) {
      return inner + JSON.stringify(entry[0]) + ': ' + formatNode(entry[1], inner);
    });
    return '{\n' + lines.join(',\n') + '\n' + indent + '}';
  }

  // ── JSON syntax highlighting ──────────────────────────────

  function mark(className, text) {
    return '<span class="' + className + '">' + text + '</span>';
  }

  function highlightString(text) {
    var inner = text.replace(/([A-Za-z.]+)(?=\()|\{[^}]+\}/g, function (match, functionName) {
      return mark(functionName ? 'j-fn' : 'j-ref', match);
    });
    return mark('j-string', inner);
  }

  function highlight(json) {
    return json.replace(/("[^"]*")(:)?|\d+|[{}[\],]+/g, function (match, string, colon) {
      if (string) return colon ? mark('j-key', string) + mark('j-brace', colon) : highlightString(string);
      return mark(/\d/.test(match) ? 'j-number' : 'j-brace', match);
    });
  }

  /** Each line is a block of its own, so that a long one wraps under its own start. */
  function toLines(html) {
    return html.split('\n').map(function (line) {
      return '<span class="code-line" style="--indent:' + line.search(/\S/) + 'ch">' + line + '\n</span>';
    }).join('');
  }

  // ── Variables table ───────────────────────────────────────

  function swatch(color) {
    return '<span class="swatch" style="background:' + color + '"></span>';
  }

  function cellContent(shown) {
    if (shown.alias) {
      return '<span class="badge border border-primary bg-transparent text-primary font-monospace fw-normal d-inline-flex align-items-center gap-2">' +
        swatch(shown.color) + shown.alias + (shown.opacity ? ' ' + shown.opacity : '') + '</span>';
    }
    if (shown.color) return swatch(shown.color) + '<span class="vars-hex">' + shown.color + '</span>';
    if (shown.text) return '<span class="vars-hex ms-0 text-wrap">' + shown.text + '</span>';
    return '<span class="vars-num-val">' + shown.number + '</span>';
  }

  function renderRow(token, columns) {
    var cells = columns.map(function (_, i) {
      // A token with one value has it in every mode.
      return '<td>' + cellContent(token.shown[i] || token.shown[0]) + '</td>';
    });
    return '<tr><td class="vars-name">' + token.path.replace('.', '/') + '</td>' + cells.join('') + '</tr>';
  }

  function renderTable(multi) {
    var columns = multi ? MODES : ['Value'];
    var headings = ['Variable'].concat(columns).map(function (name) { return '<th>' + name + '</th>'; }).join('');
    var rows = window.EXAMPLE_COLLECTIONS.map(function (collection) {
      // A token without `shown` starts with "_": it does not become a variable.
      var tokens = collection.tokens.filter(function (token) { return token.shown; });
      return '<tr><td colspan="' + (columns.length + 1) + '" class="vars-group">' + collection.name + '</td></tr>' +
        tokens.map(function (token) { return renderRow(token, columns); }).join('');
    }).join('');
    return '<div class="vars-table-wrap"><table class="vars-table"><thead><tr>' + headings + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  // ── Example controls ──────────────────────────────────────

  function initExample() {
    var toggles = {
      multi:       document.getElementById('toggle-modes'),
      description: document.getElementById('toggle-desc'),
      scope:       document.getElementById('toggle-scope')
    };
    var jsonPanel = document.getElementById('json-panel');

    function update() {
      var options = { multi: toggles.multi.checked, description: toggles.description.checked, scope: toggles.scope.checked };
      jsonPanel.innerHTML = toLines(highlight(formatNode(buildJson(options), '')));
      document.getElementById('vars-panel').innerHTML = renderTable(options.multi);
    }

    Object.values(toggles).forEach(function (toggle) { toggle.addEventListener('change', update); });
    update();
    initCopyButton(jsonPanel);
  }

  function initCopyButton(jsonPanel) {
    var button = document.getElementById('copy-json');
    var label = button.textContent;

    function show(message) {
      button.textContent = message;
      setTimeout(function () { button.textContent = label; }, COPIED_LABEL_MS);
    }

    button.addEventListener('click', function () {
      navigator.clipboard.writeText(jsonPanel.textContent).then(
        function () { show('Copied'); },
        function () {
          // The browser refused the clipboard: leave the text selected, one key press away from a copy.
          window.getSelection().selectAllChildren(jsonPanel);
          show('Press Ctrl+C or ⌘C');
        }
      );
    });
  }

  // ── Scroll Spy ────────────────────────────────────────────

  function initScrollSpy() {
    var navLinks = document.querySelectorAll('.sidebar-nav a[href^="#"]');
    if (!navLinks.length) return;

    navLinks[0].addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    var sectionIds = Array.from(navLinks).map(function (a) {
      return a.getAttribute('href').slice(1);
    });

    var sections = sectionIds.map(function (id) {
      return document.getElementById(id);
    }).filter(Boolean);

    function updateActive() {
      var offset = 100;
      var current = sections[0];

      sections.forEach(function (el) {
        var top = el.getBoundingClientRect().top + window.scrollY;
        if (top - offset <= window.scrollY) {
          current = el;
        }
      });

      navLinks.forEach(function (a) {
        a.classList.toggle('active', a.getAttribute('href') === '#' + current.id);
      });
    }

    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  // ── Init ──────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', function () {
    initExample();
    initScrollSpy();
  });

})();
