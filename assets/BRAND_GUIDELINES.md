# SSC Mock — Brand Guidelines

## Logo System

### Primary Symbol
The **Ascending Path** — an upward S-shaped arrow representing continuous progress and rank improvement.

```
┌─────────────────────────────────────┐
│   ▐                                 │
│    ▐      ▲                         │
│     ▐   ▐   ▐                       │
│      ▐ ▐ ▐                          │
│       ▐▐                            │
│       ▐▐                            │
│       ▐▐                            │
│       ▐▐                            │
│       ▐▐                            │
└─────────────────────────────────────┘
```

### Logo Files
| File | Use Case |
|------|----------|
| `logo-final.svg` | Primary symbol (scalable) |
| `logo-final-lockup.svg` | Horizontal (symbol + wordmark) |
| `logo-final-stacked.svg` | Stacked (symbol above wordmark) |
| `logo-final-small.svg` | Optimized for 16px |
| `logo-final-white.svg` | Reversed for dark backgrounds |
| `logo-final-mono-2563eb.svg` | Single-colour brand blue |

---

## Colour Palette

| Role | Hex | RGB | Use |
|------|-----|-----|-----|
| **Primary Blue** | `#2563eb` | 37, 99, 235 | Primary actions, links, symbol mono |
| **Saffron** | `#FF9933` | 255, 153, 51 | Accent highlights, Indian identity |
| **Green** | `#138808` | 19, 136, 8 | Success states, tricolor accent |
| **Dark** | `#111827` | 17, 24, 39 | Text, logo primary |
| **Light** | `#f8fafc` | 248, 250, 252 | Backgrounds |
| **White** | `#ffffff` | 255, 255, 255 | Reversed logo, cards |

### Colour Rules
- **Primary actions**: `#2563eb` on `#ffffff`
- **Reversed logo**: `#ffffff` on `#2563eb` or `#111827`
- **One-colour**: Use mono versions (`logo-final-mono-2563eb.svg`)
- **Never** use gradients, shadows, or effects on the logo

---

## Typography

| Role | Font | Weight | Size |
|------|------|--------|------|
| **Wordmark** | Inter / Helvetica Neue | 700 | Custom letter-spacing: 2px |
| **UI Headings** | Inter / system | 600 | 18–32px |
| **Body** | Inter / system | 400 | 14–16px |
| **Monospace** | JetBrains Mono / system | 400 | 12–14px |

**Wordmark rules:**
- Always `SSC MOCK` (space between)
- Letter-spacing: 2px
- All caps, weight 700
- Never stretch, skew, or modify

---

## Clear Space

Minimum clear space = **height of the arrowhead** (≈ 12px at 256px symbol)

```
┌─────────────────────────────────────┐
│           clear space               │
│  ┌─────────────────────────────┐   │
│  │          LOGO               │   │
│  └─────────────────────────────┘   │
│           clear space               │
└─────────────────────────────────────┘
```

---

## Minimum Sizes

| Context | Minimum Width |
|---------|---------------|
| **App icon** | 48px (uses `logo-final-small.svg`) |
| **Favicon** | 16px |
| **Web/print** | 24px symbol / 120px lockup |
| **Social avatar** | 96px |

**Below minimum:** Use symbol only (no wordmark)

---

## Lockups

### Horizontal (Primary)
```
[SYMBOL]  SSC MOCK
```
Spacing: 1.5× symbol height between symbol and wordmark

### Stacked (Secondary)
```
    [SYMBOL]
    SSC MOCK
```
Spacing: 0.75× symbol height

### Symbol Only
Use when space < 120px width or in app icon context

---

## Colour Variants

| Background | Logo Variant |
|------------|--------------|
| White / Light | `logo-final.svg` (black) |
| Primary Blue / Dark | `logo-final-white.svg` |
| Photo / Complex | `logo-final-white.svg` with 20% dark overlay |
| Mono print | `logo-final-mono-2563eb.svg` |

---

## Misuse — DO NOT

| ❌ Don't | ✅ Do |
|----------|-------|
| Change colours | Use provided variants |
| Stretch/skew | Scale proportionally |
| Add shadows/glow | Use as-is |
| Rotate | Keep upright |
| Add tagline to lockup | Use separate text |
| Place on busy photos without overlay | Use white variant + overlay |
| Rebuild in Canva/Figma | Use provided SVGs |
| Remove arrowhead or dot | Keep all elements |

---

## Icon Sizes (Android)

| File | Size | Use |
|------|------|-----|
| `favicon-16.png` | 16×16 | Browser tab |
| `favicon-32.png` | 32×32 | Browser tab (retina) |
| `favicon-48.png` | 48×48 | Windows tile |
| `apple-touch-icon.png` | 180×180 | iOS home screen |
| `icon-192.png` | 192×192 | Android/Chrome |
| `icon-512.png` | 512×512 | Android/Chrome (splash) |
| `maskable-512.png` | 512×512 | Android adaptive |
| `favicon.ico` | 16/32/48 | Legacy browsers |

**App adaptive icon:**
- Foreground: `android-icon-foreground.png` (79 KB)
- Background: `android-icon-background.png` (18 KB)
- Monochrome: `android-icon-monochrome.png` (4 KB)

---

## App Store Assets

| Asset | Size | Notes |
|-------|------|-------|
| **Feature graphic** | 1024×500 | Landscape, logo + tagline |
| **Phone screenshots** | 1080×1920 | 5–8 images |
| **Tablet screenshots** | 1920×1200 | Optional |
| **App icon (store)** | 512×512 | Same as `icon-512.png` |

---

## File Inventory

```
assets/
├── logo-final.svg              # Primary symbol
├── logo-final-small.svg        # 16px optimized
├── logo-final-white.svg        # Reversed
├── logo-final-mono-2563eb.svg  # Brand blue mono
├── logo-final-lockup.svg       # Horizontal
├── logo-final-stacked.svg      # Stacked
├── logo-final-black.svg        # Generated black
├── logo-final-white.svg        # Generated white
├── logo-final-mono-2563eb.svg  # Generated mono
├── logo-final-square.svg       # Square crop
├── logo-final-favicon.svg      # Favicon source
├── logo-final-app-icon.svg     # App icon source
├── favicon-16.png
├── favicon-32.png
├── favicon-48.png
├── favicon.ico
├── favicon.svg
├── apple-touch-icon.png
├── icon-192.png
├── icon-512.png
├── maskable-512.png
├── site.webmanifest
├── head-snippet.html
├── logo-final-black-512.png
├── logo-final-white-512.png
├── logo-final-mono-2563eb-512.png
├── logo-final-square-512.png
├── logo-final-favicon-512.png
├── logo-final-app-icon-512.png
└── presentation/
    ├── slide-01.png
    └── slide-02.png
```

---

## Quick Reference

| Question | Answer |
|----------|--------|
| **Primary logo** | `logo-final-lockup.svg` |
| **App icon** | `icon-512.png` (universal) |
| **Favicon** | `favicon.ico` + `favicon.svg` |
| **Brand blue** | `#2563eb` |
| **Min width (lockup)** | 120px |
| **Min width (symbol)** | 24px |
| **Clear space** | Arrowhead height |

---

## Contact

For brand questions or asset requests, refer to this document. All files are in `assets/` and version-controlled.

*Generated via logo-design skill · SSC Mock v1.0*