# Computed Variables — Figma Plugin

A Figma plugin for design systems that need expression-based tokens.

Tokens are defined in JSON with math, color modifier functions, and alias references. The plugin evaluates them and writes the computed values to Figma Variables.

## What it does

- **Modifies colors with functions** — lighten, darken, shift hue, or change opacity right inside the token value
- **Evaluates math expressions** — token values can reference other variables and use arithmetic: `"{spacing.base} * 2"`
- **Concatenates text tokens** — combine a variable reference with a static string: `"{font.family}, sans-serif"`
- **Adds OKLCH support** — a perceptually uniform color space where lightness steps look consistent across all hues
- **Imports existing Variables** — read existing Figma Variables and convert them to JSON, with all aliases preserved

## How it works

1. **Get the JSON** — start from scratch, or hit *Import from Variables* to convert existing Figma Variables to JSON in one click
2. **Add expressions** — replace static values with expressions — manually or with an AI agent
3. **Apply** — the plugin will check all the expressions and save the computed values to Figma Variables

> **Recommendation:** treat the JSON file as the single source of truth. Store it on GitHub — versioned, reviewable, portable. Use the same file for Figma and your frontend token pipeline. Figma Variables become an output, not the source.

## Expressions

| Expression | Example | Result |
|---|---|---|
| Alias | `"{color.primary}"` | `#0066FF` |
| Math | `"{spacing.base} * 2"`, `"Math.round({spacing.base} * 1.3)"` | `16`, `10` |
| Merge text | `"{font.family}, sans-serif"` | `Inter, sans-serif` |
| Opacity | `"alpha({color.primary}, 50%)"` | `rgba(0, 102, 255, 0.5)` |
| Opacity (token reference) | `"alpha({color.primary}, {opacity.subtle})"` — `opacity.subtle = 0.05` | `rgba(0, 102, 255, 0.05)` |
| Opacity (expression) | `"alpha({color.primary}, {opacity.subtle} * 2)"` — `opacity.subtle = 0.05` | `rgba(0, 102, 255, 0.1)` |
| Darken | `"darken({color.primary}, 30%)"` | `#0027C3` |
| Lighten | `"lighten({color.primary}, 30%)"` | `#3992FF` |
| Saturate | `"saturate({color.primary}, 50%)"` | `#003BFF` |
| Desaturate | `"desaturate({color.primary}, 65%)"` | `#5976A7` |
| Hue shift | `"hueShift({color.primary}, 30deg)"` | `#7D47F4` |
| Plain color | `"#0066FF"` | `#0066FF` |
| Plain number | `8` | `8` |
| Plain text | `"Inter"` | `Inter` |

> Amounts can also reference another token, e.g. `"alpha({color.primary}, {opacity.subtle})"`. That token can hold a percentage (`5%`) or a decimal (`0.05`) — for `hueShift()`, just degrees. An amount can also be arithmetic, e.g. `"alpha({color.primary}, {opacity.subtle} * 2)"`.

### Accepted color formats

| Format | Example |
|---|---|
| Hex | `"#0066FF"` |
| RGB | `"rgb(0, 102, 255)"` |
| RGBA | `"rgba(0, 102, 255, 0.5)"` |
| OKLCH | `"oklch(0.5 0.22 265)"` |
| OKLCH + alpha | `"oklch(0.5 0.22 265 / 0.5)"` |


## Excluding tokens

Prefix any key with `_` to exclude it from being applied to Figma Variables. Works at any nesting level: collection, group, or individual token.

```json
{
  "spacing": {
    "_base": { "$type": "number", "$value": 8 },
    "xs":    { "$type": "number", "$value": "{spacing._base} * 1" },
    "sm":    { "$type": "number", "$value": "{spacing._base} * 1.5" },
    "md":    { "$type": "number", "$value": "{spacing._base} * 2" },
    "lg":    { "$type": "number", "$value": "{spacing._base} * 3" },
    "xl":    { "$type": "number", "$value": "{spacing._base} * 4" }
  }
}
```

`_base` is a helper — it is not created as a Figma Variable. `xs`–`xl` are applied with their computed values.

## Examples

`angle._accent` does not become a variable: its name starts with `_`. `opacity.selected` holds `12` and means 12% because of its `COLOR_OPACITY` scope.

### Simple example with one mode
```json
{
  "foundation": {
    "color": {
      "blue": { "$type": "color", "$value": "#0066FF" },
      "white": { "$type": "color", "$value": "#FFFFFF" },
      "black": { "$type": "color", "$value": "#16181D" }
    },
    "angle": {
      "_accent": { "$type": "number", "$value": 30 }
    },
    "opacity": {
      "selected": {
        "$type": "number",
        "$value": 12,
        "$scope": "COLOR_OPACITY"
      }
    },
    "spacing": {
      "base": { "$type": "number", "$value": 8 }
    },
    "font": {
      "family": { "$type": "string", "$value": "Inter" }
    }
  },
  "semantic": {
    "color": {
      "background": { "$type": "color", "$value": "{color.white}" },
      "text": { "$type": "color", "$value": "{color.black}" },
      "button": { "$type": "color", "$value": "{color.blue}" },
      "buttonHover": {
        "$type": "color",
        "$value": "darken({color.button}, 15%)"
      },
      "success": { "$type": "color", "$value": "oklch(0.6 0.15 150)" },
      "accent": {
        "$type": "color",
        "$value": "hueShift({color.button}, {angle._accent})"
      },
      "selected": {
        "$type": "color",
        "$value": "alpha({color.blue}, {opacity.selected})"
      },
      "pressed": {
        "$type": "color",
        "$value": "alpha({color.blue}, {opacity.selected} * 2)"
      }
    },
    "spacing": {
      "small": { "$type": "number", "$value": "{spacing.base} / 2" },
      "medium": { "$type": "number", "$value": "{spacing.base} * 2" },
      "large": {
        "$type": "number",
        "$value": "Math.round({spacing.base} * 3.3)"
      }
    },
    "font": {
      "body": {
        "$type": "string",
        "$value": "{font.family}, sans-serif"
      }
    }
  }
}
```

### Two modes, Description, Scope
A token with one value has it in every mode.

`$scope` sets where a variable appears in Figma's pickers. Leave it out and Apply keeps the variable's current scope; write `"ALL"` to show it everywhere, or `[]` to hide it from every picker.
```json
{
  "foundation": {
    "color": {
      "blue": {
        "$type": "color",
        "$value": "#0066FF",
        "$description": "Main brand color",
        "$scope": "ALL_FILLS"
      },
      "white": { "$type": "color", "$value": "#FFFFFF" },
      "black": { "$type": "color", "$value": "#16181D" }
    },
    "angle": {
      "_accent": { "$type": "number", "$value": 30 }
    },
    "opacity": {
      "selected": {
        "$type": "number",
        "$value": 12,
        "$scope": "COLOR_OPACITY"
      }
    },
    "spacing": {
      "base": {
        "$type": "number",
        "$value": 8,
        "$description": "All spacing is counted from it",
        "$scope": "GAP"
      }
    },
    "font": {
      "family": {
        "$type": "string",
        "$value": "Inter",
        "$scope": "FONT_FAMILY"
      }
    }
  },
  "semantic": {
    "color": {
      "background": {
        "$type": "color",
        "$value": {
          "Light": "{color.white}",
          "Dark": "{color.black}"
        },
        "$description": "Page background",
        "$scope": "FRAME_FILL"
      },
      "text": {
        "$type": "color",
        "$value": {
          "Light": "{color.black}",
          "Dark": "{color.white}"
        },
        "$description": "Main text",
        "$scope": "TEXT_FILL"
      },
      "button": {
        "$type": "color",
        "$value": "{color.blue}",
        "$description": "Main button",
        "$scope": ["FRAME_FILL", "SHAPE_FILL"]
      },
      "buttonHover": {
        "$type": "color",
        "$value": {
          "Light": "darken({color.button}, 15%)",
          "Dark": "lighten({color.button}, 15%)"
        }
      },
      "success": {
        "$type": "color",
        "$value": {
          "Light": "oklch(0.6 0.15 150)",
          "Dark": "oklch(0.75 0.15 150)"
        }
      },
      "accent": {
        "$type": "color",
        "$value": "hueShift({color.button}, {angle._accent})"
      },
      "selected": {
        "$type": "color",
        "$value": "alpha({color.blue}, {opacity.selected})"
      },
      "pressed": {
        "$type": "color",
        "$value": "alpha({color.blue}, {opacity.selected} * 2)"
      }
    },
    "spacing": {
      "small": {
        "$type": "number",
        "$value": "{spacing.base} / 2",
        "$scope": "GAP"
      },
      "medium": {
        "$type": "number",
        "$value": "{spacing.base} * 2",
        "$scope": "GAP"
      },
      "large": {
        "$type": "number",
        "$value": "Math.round({spacing.base} * 3.3)",
        "$scope": "GAP"
      }
    },
    "font": {
      "body": {
        "$type": "string",
        "$value": "{font.family}, sans-serif",
        "$description": "Font with a fallback"
      }
    }
  }
}
```
