# Design System — Ветеринарная клиника «Чеширский Кот» (Липецк)

Synthesized using `ui-ux-pro-max` editorial & accessibility guidelines combined with the clinic's official cobalt emblem and anti-neuroslop art direction.

## Visual Direction
- **Style:** Editorial Magazine Grid + Tactile Swiss Minimalism (asymmetric 12-column grid, hairline 1px dividers, large documentary photography, zero gradients/blobs/glassmorphism/emojis).
- **Brand Anchor:** Deep archival cobalt ink rooted in the clinic's official Cheshire Cat logo (`#000180` / `#0B1552` / `#111A44`).
- **Canvas:** Warm milk paper (`#F6F4EE`), secondary warm linen (`#ECE8DF`), crisp flat white (`#FFFFFF`) bounded by `1px solid rgba(17, 26, 68, 0.13)`.
- **Accent (CTA & active states only):** Burnt terracotta (`#B35535`, hover `#974428`).

## Typography
- **Editorial Headings:** `Literata` (optical size, tight tracking `-0.02em`, `text-wrap: balance`).
- **Body & UI:** `Golos Text` (`16px` base, `line-height: 1.6`, readable measure `<= 65ch`).
- **Numeric Precision:** `font-variant-numeric: tabular-nums` on phone numbers, prices, hours, ratings, and admin timestamps.

## Applied `ui-ux-pro-max` UX & Accessibility Checklist
- WCAG AA contrast `>= 4.5:1` on all light and dark surfaces.
- `scroll-padding-top: 92px` so sticky navigation never obscures anchor headings or focused elements (*Focus Not Obscured*).
- Visible `focus-visible` terracotta ring (`2px solid #B35535`, `offset: 2px`) on every interactive control.
- Minimum `44×44px` touch targets and `env(safe-area-inset-bottom)` clearance on the mobile 1-tap action bar.
- Forms implement focusable error summary (`role="alert" tabindex="-1"`), inline field errors (`aria-invalid`), preserved user input on validation/network failures, and clear disabled submitting state.
- `prefers-reduced-motion` disables scroll reveal and smooth scrolling cleanly.
- Admin dashboard (`/admin.html`) uses Minimal Swiss tabular layout with password-manager-friendly Supabase Auth login.
