(function () {
  'use strict';

  var MODES = ['Light', 'Dark'];
  var COPIED_LABEL_MS = 2000;
  // Must stay above the largest scroll-margin-top of a section in style.css.
  var ACTIVE_SECTION_OFFSET_PX = 120;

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
    return text.replace(/([A-Za-z.]+)(?=\()|\{[^}]+\}|#[0-9A-F]{6}|\d+(?:\.\d+)?%?/g, function (match, functionName) {
      if (functionName) return mark('j-fn', match);
      return mark(match[0] === '{' ? 'j-ref' : 'j-number', match);
    });
  }

  /** Token, group and mode names stand out; keys such as "$type" do not. */
  function highlightKey(key) {
    return key.startsWith('"$') ? key : mark('j-name', key);
  }

  function highlight(json) {
    return json.replace(/("[^"]*")(:)?|\d+/g, function (match, string, colon) {
      if (!string) return mark('j-number', match);
      return colon ? highlightKey(string) + colon : highlightString(string);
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
      return '<span class="vars-alias">' + swatch(shown.color) + shown.alias + '</span>' + (shown.opacity ? ' ' + shown.opacity : '');
    }
    if (shown.color) return swatch(shown.color) + shown.color;
    return shown.text || String(shown.number);
  }

  function renderRow(token, columns) {
    var cells = columns.map(function (_, i) {
      // A token with one value has it in every mode.
      return '<td>' + cellContent(token.shown[i] || token.shown[0]) + '</td>';
    });
    return '<tr><th scope="row">' + token.path.replace('.', '/') + '</th>' + cells.join('') + '</tr>';
  }

  function renderCollection(collection, multi) {
    var columns = multi ? MODES : ['Value'];
    var headings = ['Variable'].concat(columns).map(function (name) { return '<th scope="col">' + name + '</th>'; }).join('');
    // A token without `shown` starts with "_": it does not become a variable.
    var rows = collection.tokens
      .filter(function (token) { return token.shown; })
      .map(function (token) { return renderRow(token, columns); })
      .join('');
    return '<div class="vars-group"><h4>' + collection.name + '</h4>' +
      '<table class="table vars-table' + (multi ? ' vars-table-modes' : '') + '"><thead><tr>' + headings + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function renderVariables(multi) {
    return window.EXAMPLE_COLLECTIONS.map(function (collection) { return renderCollection(collection, multi); }).join('');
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
      document.getElementById('vars-panel').innerHTML = renderVariables(options.multi);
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
      window.scrollTo({ top: 0 });
    });

    var sectionIds = Array.from(navLinks).map(function (a) {
      return a.getAttribute('href').slice(1);
    });

    var sections = sectionIds.map(function (id) {
      return document.getElementById(id);
    }).filter(Boolean);

    function updateActive() {
      var current = sections[0];

      sections.forEach(function (el) {
        var top = el.getBoundingClientRect().top + window.scrollY;
        if (top - ACTIVE_SECTION_OFFSET_PX <= window.scrollY) {
          current = el;
        }
      });

      navLinks.forEach(function (a) {
        if (a.getAttribute('href') === '#' + current.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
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
