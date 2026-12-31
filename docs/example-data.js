// The example on the page. `shown` is what the plugin computes for each mode: when a value
// changes, load the JSON into the plugin and copy the new results from there.
window.EXAMPLE_COLLECTIONS = [
  {
    name: 'foundation',
    tokens: [
      { path: 'color.blue',       type: 'color',  light: '#0066FF', description: 'Main brand color', scope: 'ALL_FILLS', shown: [{ color: '#0066FF' }] },
      { path: 'color.white',      type: 'color',  light: '#FFFFFF', shown: [{ color: '#FFFFFF' }] },
      { path: 'color.black',      type: 'color',  light: '#16181D', shown: [{ color: '#16181D' }] },
      { path: 'angle._accent',    type: 'number', light: 30 },
      // The scope is part of the meaning here: with it, 12 is 12%.
      { path: 'opacity.selected', type: 'number', light: 12, scope: 'COLOR_OPACITY', isScopeRequired: true, shown: [{ number: 12 }] },
      { path: 'spacing.base',     type: 'number', light: 8, description: 'All spacing is counted from it', scope: 'GAP', shown: [{ number: 8 }] },
      { path: 'font.family',      type: 'string', light: 'Inter', scope: 'FONT_FAMILY', shown: [{ text: 'Inter' }] }
    ]
  },
  {
    name: 'semantic',
    tokens: [
      { path: 'color.background', type: 'color', light: '{color.white}', dark: '{color.black}', description: 'Page background', scope: 'FRAME_FILL',
        shown: [{ alias: 'color/white', color: '#FFFFFF' }, { alias: 'color/black', color: '#16181D' }] },
      { path: 'color.text', type: 'color', light: '{color.black}', dark: '{color.white}', description: 'Main text', scope: 'TEXT_FILL',
        shown: [{ alias: 'color/black', color: '#16181D' }, { alias: 'color/white', color: '#FFFFFF' }] },
      { path: 'color.button', type: 'color', light: '{color.blue}', description: 'Main button', scope: ['FRAME_FILL', 'SHAPE_FILL'],
        shown: [{ alias: 'color/blue', color: '#0066FF' }] },
      { path: 'color.buttonHover', type: 'color', light: 'darken({color.button}, 15%)', dark: 'lighten({color.button}, 15%)',
        shown: [{ color: '#0049E1' }, { color: '#227CFF' }] },
      { path: 'color.success', type: 'color', light: 'oklch(0.6 0.15 150)', dark: 'oklch(0.75 0.15 150)',
        shown: [{ color: '#25984D' }, { color: '#5DC879' }] },
      { path: 'color.accent', type: 'color', light: 'hueShift({color.button}, {angle._accent})',
        shown: [{ color: '#7D47F4' }] },
      { path: 'color.selected', type: 'color', light: 'alpha({color.blue}, {opacity.selected})',
        shown: [{ alias: 'color/blue', color: 'rgba(0, 102, 255, 0.12)', opacity: '12%' }] },
      { path: 'color.pressed', type: 'color', light: 'alpha({color.blue}, {opacity.selected} * 2)',
        shown: [{ alias: 'color/blue', color: 'rgba(0, 102, 255, 0.24)', opacity: '24%' }] },
      { path: 'spacing.small',  type: 'number', light: '{spacing.base} / 2', scope: 'GAP', shown: [{ number: 4 }] },
      { path: 'spacing.medium', type: 'number', light: '{spacing.base} * 2', scope: 'GAP', shown: [{ number: 16 }] },
      { path: 'spacing.large',  type: 'number', light: 'Math.round({spacing.base} * 3.3)', scope: 'GAP', shown: [{ number: 26 }] },
      { path: 'font.body', type: 'string', light: '{font.family}, sans-serif', description: 'Font with a fallback', shown: [{ text: 'Inter, sans-serif' }] }
    ]
  }
];
