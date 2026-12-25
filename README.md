<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/banner-dark.webp">
  <img src=".github/images/banner-light.webp" alt="Rime, frosted liquid glass over a snowy lake with red cabins" width="100%">
</picture>

<h3>Frosted liquid glass for any website, in two files</h3>

Modelled on the material in iOS 26 and iOS 27, with light and dark themes.<br>
No build step, no dependencies, no requests to other servers.

[**Live demo**](https://comma-off.github.io/Rime/) &nbsp;&nbsp; [Install](#install) &nbsp;&nbsp; [Components](#components) &nbsp;&nbsp; [Settings](#settings) &nbsp;&nbsp; [Browser support](#browser-support) &nbsp;&nbsp; [Examples](#try-it)

</div>

## What you get

- **Real refraction.** Light bends at the edges, calculated with lens maths, on top of an adjustable frost.
- **Liquid motion.** Glass swells under a finger, neighbours merge like droplets, and the selection glides along the tab bar.
- **Both styles.** Fix iOS 26 or iOS 27 for your site, or give visitors a toggle.
- **Themes that adapt.** Light, dark or automatic, for the page, a section, or whatever is behind the glass.
- **Ready components.** Tab bars, switches, sliders, menus, sheets, alerts, toasts and more.
- **Accessible.** It follows the visitor's settings for transparency, contrast and motion.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/controls-dark.webp">
  <img src=".github/images/controls-light.webp" alt="Rime buttons, a segmented control, a search field, switches and a slider over a knitted pattern" width="100%">
</picture>

## Install

Copy [`rime.min.css`](rime.min.css) and [`rime.min.js`](rime.min.js) to your site and link them in `<head>`:

```html
<link rel="stylesheet" href="rime.min.css">
<script src="rime.min.js"></script>
```

Then add a class:

```html
<button class="rime rime-button rime-interactive">Save</button>
```

That's all. Everything else in this repository is the readable source, the demo and the examples.

> [!TIP]
> To bend light in Safari and Firefox too, add `data-rime-scene` to the section behind your glass. [How it works](#bending-in-safari-and-firefox)

When you update to a new version, add its number to the addresses (`rime.min.js?v=1.5.3`), or browsers may keep using the old files for a while.

`rime.css` also works without the script: you keep the frost, themes, buttons, switches, cards and fields.

## Try it

See the [live demo](https://comma-off.github.io/Rime/), or open `index.html` in a browser; no server needed. `examples/` has three small pages to copy from:

| Page | Style |
|---|---|
| [`toggle.html`](examples/toggle.html) | Visitors choose iOS 26 or 27 |
| [`always-26.html`](examples/always-26.html) | Fixed to iOS 26 by the site |
| [`always-27.html`](examples/always-27.html) | Fixed to iOS 27 by the site |

## The material

```html
<div class="rime rime-card">A panel</div>
<button class="rime rime-button rime-interactive">Save</button>
<button class="rime rime--tint rime-button rime-interactive">Buy</button>
```

| Class | What it does |
|---|---|
| `rime` | The glass. Capsule-shaped by default |
| `rime--clear` | More see-through, for photos and video |
| `rime--tint` | Coloured with `--rime-tint`, or the accent colour |
| `rime--identity` | Turns the glass off, keeps the layout |
| `rime--grain` | Adds a fine frosted grain |
| `rime-rect`, `rime-circle`, `rime-capsule` | Shape |
| `rime-concentric` | Corners that follow the parent's; set `--rime-pad` to its padding |
| `rime-interactive` | Swells, stretches and lights up when pressed |

### Never glass on glass

Apple says to [always avoid glass on glass](https://developer.apple.com/videos/play/wwdc2025/219/) and to use fills for whatever sits on top, and Rime enforces it. The selection pill in a tab bar and the thumbs of switches and sliders are fills. Glass inside glass is drawn as a flat fill. When a fixed bar, menu, sheet, alert or dragged shape passes over other glass, the lower one goes flat until it is clear again. Inside glass, use `rime-button--quiet` or `rime-button--solid`.

## Themes

Follows the system by default. Force one with `data-rime-theme="light"`, `"dark"` or `"auto"` on `<html>` or on any section. If your site has only a light design, set `light`.

`data-rime-adaptive` on a glass element makes it switch to suit what is behind it. It reads background colours and same-origin `<img>`s. For CSS background images and video, mark the section with `data-rime-backdrop="dark"` or `"light"`.

## iOS 26 or iOS 27 style

iOS 27 adds a dark edge, brighter highlights and stronger diffusion. iOS 26 is softer. Decide who chooses:

**Your site decides.** The style is fixed. Saved choices are ignored and any toggle hides itself.

```html
<html data-rime-version="26">
```

**The visitor decides.** Put a toggle anywhere; the choice is remembered. Leave the attributes off `<html>` to start on iOS 27, or set another starting point with `data-rime-version-choice`:

```html
<html data-rime-version="26" data-rime-version-choice>
…
<div class="rime" data-rime-version-toggle></div>
```

Put `data-rime-version-only` on a label or row around the toggle to hide it too when the style is fixed.

**Your code decides**, for example from a CMS setting: `Rime.set({ version: '26' }, { force: true })`. Without `force` it only sets the current choice, and does nothing if the style is fixed. `Rime.get().versionFixed` tells you which case applies.

The style can't be detected from the visitor's device; choose it with one of the options above.

## Components

<details>
<summary><b>Tab bar</b></summary>

Use `<a>` for pages, or `<button aria-controls="panel-id">` for panels. `data-rime-minimize` shrinks the bar while scrolling down. With links to sections of the same page, `data-rime-spy` moves the selection along once scrolling stops.

```html
<nav class="rime rime-tabs rime-tabbar" data-rime-minimize>
  <a href="/" data-selected><svg>…</svg>Home</a>
  <a href="/search"><svg>…</svg>Search</a>
</nav>
```

</details>

<details>
<summary><b>Segmented control</b></summary>

The same as a tab bar, without `rime-tabbar`.

```html
<div class="rime rime-tabs"><button>Day</button><button data-selected>Week</button></div>
```

</details>

<details>
<summary><b>Switch, slider, search field and toolbar</b></summary>

```html
<input type="checkbox" role="switch" class="rime-switch">
<input type="range" class="rime-slider">
<label class="rime rime-field"><input type="search" placeholder="Search"></label>
<div class="rime rime-bar"><button class="rime-button rime-button--icon">…</button></div>
```

</details>

<details>
<summary><b>Menu</b></summary>

```html
<button class="rime rime-button" data-rime-menu="#more">More</button>
<div class="rime rime-menu" id="more"><button class="rime-menu__item" data-value="copy">Copy</button></div>
```

</details>

<details>
<summary><b>Sheet</b></summary>

Drag it to resize or dismiss.

```html
<button data-rime-open="#sheet">Open</button>
<dialog class="rime rime-sheet" id="sheet" data-detents="medium large">
  <div class="rime-sheet__body">… <button data-rime-close>Done</button></div>
</dialog>
```

</details>

<details>
<summary><b>Merging group</b></summary>

`data-spacing` is the distance at which shapes join. `data-rime-drag` lets people move one, and `data-rime-drag="return"` makes it spring back.

```html
<div class="rime-group" id="tools" data-spacing="30">
  <button class="rime rime-button" data-rime-toggle="#tools">+</button>
  <button class="rime rime-button" data-rime-extra hidden>Pencil</button>
</div>
```

</details>

<details>
<summary><b>Scroll edge</b></summary>

Soft by default. Add `rime-edge--hard`, `rime-edge--uniform` (iOS 27) or `rime-edge--bottom`.

```html
<div class="rime-edge rime-edge--uniform"></div>
```

</details>

<details>
<summary><b>Layered app icon</b></summary>

```html
<span class="rime-icon" style="background:linear-gradient(#4aa3ff,#0a5cff)"><svg>…</svg></span>
```

</details>

## Settings

CSS variables, for the page or any element:

| Variable | Default | |
|---|---|---|
| `--rime-level` | `.5` | 0 clear to 1 heavily frosted, like the iOS 27 slider. Never fully solid |
| `--rime-frost` | `14px` | Blur. Scales with the level, never reaches zero |
| `--rime-radius` | `26px` | Cards, menus, sidebars |
| `--rime-accent` | blue | Tint, sliders, focus rings |
| `--rime-light-angle` | `145deg` | Direction of the highlight |
| `--rime-page` | white / black | Page colour, used by the scroll edge |

From JavaScript: `Rime.set({ theme, level, version, frost, accent, refraction, dispersion, bezel }, { save: true })`. Saved settings are restored on the next visit. `Rime.reset()` forgets them. `refraction` is a strength (0 is off, 1 is normal).

Controls can be bound without any code:

```html
<input class="rime-slider" type="range" max="100" data-rime-bind="level">
<div class="rime rime-tabs" data-rime-bind="theme">
  <button data-value="auto">Auto</button>
  <button data-value="light">Light</button>
  <button data-value="dark">Dark</button>
</div>
```

## JavaScript

```js
await Rime.alert({ title: 'Delete?', message: 'You can’t undo this.',
  actions: [{ label: 'Cancel', value: '' }, { label: 'Delete', value: 'yes', primary: true }] }); // 'yes' or null
Rime.toast('Saved');
Rime.open('#sheet');  Rime.close('#sheet');
Rime.select(tabs, 'week');
Rime.morph(group, () => { extra.hidden = false; });   // animate any change to a group
Rime.trackLight();    // highlights follow the mouse or phone tilt; call from a tap on iPhone
```

Events, all bubbling: `rime:change` (tabs, `detail.value`), `rime:select` (menu items), `rime:toggle` (groups), `rime:settings`, `rime:ready`.

Elements added later are picked up automatically, so it works with React, Vue and similar.

## Browser support

| | Frost, themes, components, merging | Light bending at the edges |
|---|---|---|
| Chrome, Edge, Opera, Android (Chromium) | Yes | Yes, over anything |
| Safari, every browser on iPhone, Firefox | Yes | Yes, over sections marked `data-rime-scene` |

### Bending in Safari and Firefox

These browsers can't filter what is behind an element, only the element's own content. Mark the section behind your glass, and Rime puts an aligned copy of it inside the glass and bends that:

```html
<section class="hero" data-rime-scene> … glass goes here, or floats above … </section>
```

It needs no other change and does nothing in Chromium. Good to know:

- The glass must lie fully inside the marked section. Elsewhere it falls back to plain frost, for example while a fixed bar crosses from one section to the next.
- In Safari, merged groups keep plain frost, and the bend at round corners is slightly simplified.
- Copies update when the section's content changes. They are sealed in shadow DOM and hidden from screen readers, your scripts and your forms.
- Sections with `<video>` or `<iframe>`, or more than 4000 elements, keep plain frost. So do sheets and alerts, and any glass while it moves over its background.
- Every piece of glass holds its own copy, so mark the hero or a card, not a very long page. Keep the background on the section itself, and avoid `background-attachment: fixed`.

`Rime.refracts` is true where the browser bends light by itself. Needs a browser from about mid-2024 or later (`light-dark()`).

Tested in Chromium, Firefox 162 and WebKitGTK 2.52 (Safari's engine, on Linux). Automated Firefox screenshots leave out `backdrop-filter`, so glass looks unfrosted in them; it is fine in the real window.

## Good to know

- **Parents:** `opacity`, `filter`, `mask` or `mix-blend-mode` on an ancestor cuts the glass off from the page behind it. This is a CSS rule. Fade the content, not the wrapper.
- **Speed:** blur costs GPU time. Keep glass for controls and navigation, as Apple advises, rather than every card in a long list. Phones and tablets start in a light quality: frost, themes and motion, but no bending. A computer that drops frames is switched to it too. Choose yourself with `Rime.set({ quality: 'full' })`, `'light'` or `'auto'`; `Rime.get().lite` tells you which one is active.
- **Content Security Policy:** allow `img-src data:` and inline styles.
- **Accessibility:** follows the visitor's settings for reduced transparency, more contrast, reduced motion and forced colours.
- **Not covered:** content extending behind sidebars, and glass inside shadow DOM.

## Development

Edit `rime.css` and `rime.js`, then rebuild the `.min` files:

```sh
npm install
npm run build
```

## Licence

Apache License 2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE). Use it in anything, commercial or not. If you pass Rime on, include the licence, keep the notices, and say which files you changed. Versions up to 1.5.2 were released under MIT. The demo font, Familjen Grotesk, has its own licence, the SIL Open Font License ([text](demo/familjen-grotesk-LICENSE.txt)).

An independent project, not affiliated with Apple. It contains no Apple code, icons or fonts.
