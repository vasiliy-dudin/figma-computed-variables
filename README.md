# Computed Variables

A Figma plugin that adds formulas to variables and design tokens.

[Install on Figma](https://www.figma.com/community/plugin/1620466456228016831/computed-variables) · [Documentation](https://vasiliy-dudin.github.io/figma-computed-variables/)

## What it does

- **Changes colors with functions.** Lighten or darken a color, shift its hue or change its opacity right in the token value.
- **Does the math.** Calculate a value from another token: `"{spacing.base} * 2"`.
- **Joins text.** Add your own text to a token: `"{font.family}, sans-serif"`.
- **Supports OKLCH.** In this color format, equal lightness steps look equal to the eye, whatever the hue.
- **Imports your variables.** Turns the variables you already have in Figma into JSON and keeps their aliases.

## How it works

1. **Get the JSON.** Write it from scratch, or click *Import from Variables* to turn your Figma variables into JSON.
2. **Add formulas.** Replace fixed values with formulas, by hand or with an AI agent.
3. **Apply.** The plugin checks the formulas and writes the results to Figma Variables.

> **Keep the JSON file as your source of truth.** Store it on GitHub, where you can review changes and go back to older versions. Your frontend can use the same file. Figma Variables are then just the output.

## Formulas

| Formula | Example | Result |
|---|---|---|
| Alias | `"{color.primary}"` | `#0066FF` |
| Math | `"{spacing.base} * 2"`, `"Math.round({spacing.base} * 1.3)"` | `16`, `10` |
| Merge text | `"{font.family}, sans-serif"` | `Inter, sans-serif` |
| Opacity | `"alpha({color.primary}, 50%)"` | `rgba(0, 102, 255, 0.5)` |
| Opacity from a token | `"alpha({color.primary}, {opacity.subtle})"` | `rgba(0, 102, 255, 0.05)` |
| Opacity with math | `"alpha({color.primary}, 25% * 2)"` | `rgba(0, 102, 255, 0.5)` |
| Darken | `"darken({color.primary}, 30%)"` | `#0027C3` |
| Lighten | `"lighten({color.primary}, 30%)"` | `#3992FF` |
| Saturate | `"saturate({color.primary}, 50%)"` | `#003BFF` |
| Desaturate | `"desaturate({color.primary}, 65%)"` | `#5976A7` |
| Hue shift | `"hueShift({color.primary}, 30deg)"` | `#7D47F4` |
| Plain color | `"#0066FF"` | `#0066FF` |
| Plain number | `8` | `8` |
| Plain text | `"Inter"` | `Inter` |

In these examples, `spacing.base` is `8` and `opacity.subtle` is `0.05`.

The amount in a color function can be a number with a unit (`30%`, `30deg`), a token or math, such as `{opacity.hover} * 2`. An amount token can hold `5%` or `0.05`, and for `hueShift()` it holds degrees. In math, you can leave units out.

### `alpha()` stays linked in Figma

`"alpha({color.primary}, 50%)"` becomes a reference to `color/primary` at 50% opacity, so it follows the base color. To link the opacity token too, give it `"$scope": "COLOR_OPACITY"` and write `60` for 60%, as Figma does.

- Nested `alpha()` links to the original color and multiplies the opacities: 50% of 50% is 25%. Import brings it back in this short form.
- Opacity with math is saved as a number, because Figma can't multiply. The color stays linked.
- A base color with its own transparency, such as `#0066FF80`, gives a fixed color with no link.

### Accepted color formats

| Format | Example |
|---|---|
| Hex | `"#0066FF"` |
| RGB | `"rgb(0, 102, 255)"` |
| RGBA | `"rgba(0, 102, 255, 0.5)"` |
| OKLCH | `"oklch(0.5 0.22 265)"` |
| OKLCH + alpha | `"oklch(0.5 0.22 265 / 0.5)"` |

## Excluding tokens

Start a name with `_`, and the plugin won't add it to Figma Variables. This works for a collection, a group or a single token.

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

Here `_base` is only a helper. The sizes from `xs` to `xl` become variables with computed values.

## Examples

### One mode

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

The `semantic` collection in Figma after Apply:

| Variable | Value |
|---|---|
| `color/background` | alias of `color/white` |
| `color/text` | alias of `color/black` |
| `color/button` | alias of `color/blue` |
| `color/buttonHover` | `#0049E1` |
| `color/success` | `#25984D` |
| `color/accent` | `#7D47F4` |
| `color/selected` | `color/blue` at 12% opacity |
| `color/pressed` | `color/blue` at 24% opacity |
| `spacing/small` | `4` |
| `spacing/medium` | `16` |
| `spacing/large` | `26` |
| `font/body` | `Inter, sans-serif` |

`angle._accent` has no variable because its name starts with `_`.

### Two modes, descriptions and scopes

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
