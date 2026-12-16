# 002 — Real Modal Entrances & Trigger-Anchored Popover Animations

- **Status**: DONE
- **Commit**: fd3b2ec
- **Severity**: HIGH
- **Category**: Physicality & Origin
- **Estimated scope**: 6 files, CSS keyframes + class wiring

## Problem

1. `components/dashboard/TextStyleModal.tsx:227,231` and `components/dashboard/ResetConfirmationModal.tsx:22,30` apply `animate-in fade-in zoom-in-95`, which do nothing because `tailwindcss-animate` is not installed in `package.json`. Modals snap onto screen in 0ms.
2. Trigger-anchored menus and popovers (`Add Element` at `LiveControlBoard.tsx:1138`, `Group Into Row` at `LiveControlBoard.tsx:217`, `Share Style With` at `StyleGroupBoard.tsx:396`, and `FontPicker` at `FontPicker.tsx:70`) pop in instantaneously without scaling from their trigger (`transform-origin`).

```tsx
/* components/dashboard/TextStyleModal.tsx:227-231 — current */
<div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 font-poppins">
  <div className="relative flex flex-col w-full max-w-xl max-h-[85vh] bg-[#141416] border border-white/20 rounded-[16px] shadow-2xl overflow-hidden text-white my-auto animate-in zoom-in-95 duration-150">
```

## Target

- Define crisp CSS entrance animations in `app/globals.css` using `var(--ease-out)` (`cubic-bezier(0.23, 1, 0.32, 1)`), never starting from `scale(0)`:

```css
@keyframes modalBackdropIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes modalDialogIn {
  from { opacity: 0; transform: scale(0.95) translateY(6px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
@keyframes popoverIn {
  from { opacity: 0; transform: scale(0.96) translateY(-4px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
.animate-modal-backdrop {
  animation: modalBackdropIn 180ms var(--ease-out) both;
}
.animate-modal-dialog {
  animation: modalDialogIn 220ms var(--ease-out) both;
}
.animate-popover-in {
  animation: popoverIn 160ms var(--ease-out) both;
}
```

- Apply `origin-top-right animate-popover-in` to right-aligned dropdowns (`Add Element`, `Group Into Row`, `Share Style With`) and `origin-top animate-popover-in` to `FontPicker`.
- Apply `animate-modal-backdrop` and `animate-modal-dialog` to `TextStyleModal` and `ResetConfirmationModal`.

## Repo conventions to follow

- All `@keyframes` and `.animate-*` utilities live in `app/globals.css` alongside `.animate-slide-up-in`.
- Reduced-motion fallback in `app/globals.css` overrides `.animate-modal-dialog` and `.animate-popover-in` to use `reducedFadeIn 160ms ease both` (opacity only, no movement).

## Steps

1. Add `modalBackdropIn`, `modalDialogIn`, `popoverIn` keyframes and `.animate-modal-backdrop`, `.animate-modal-dialog`, `.animate-popover-in` classes to `app/globals.css`, plus include them inside `@media (prefers-reduced-motion: reduce)`.
2. Edit `components/dashboard/TextStyleModal.tsx`: replace `animate-in fade-in duration-150` with `animate-modal-backdrop` on the overlay and replace `animate-in zoom-in-95 duration-150` with `animate-modal-dialog` on the dialog container.
3. Edit `components/dashboard/ResetConfirmationModal.tsx`: replace `animate-in fade-in duration-200` with `animate-modal-backdrop` and replace `animate-in zoom-in-95 duration-200` with `animate-modal-dialog`.
4. Edit `components/dashboard/LiveControlBoard.tsx`: add `origin-top-right animate-popover-in` to the `Group Into Row` menu and the `Add Element` menu.
5. Edit `components/dashboard/StyleGroupBoard.tsx`: add `origin-top-right animate-popover-in` to the `Share Style With` menu.
6. Edit `components/dashboard/FontPicker.tsx`: add `origin-top animate-popover-in` to the FontPicker popover menu.

## Boundaries

- Do NOT install `tailwindcss-animate` or `framer-motion`.
- Do NOT alter modal backdrop click handlers, keyboard handlers, or state logic.
- Modals keep `transform-origin: center` (exempt per AUDIT.md).

## Verification

- **Mechanical**: `bun test`, `npx tsc --noEmit`, `npx eslint components/dashboard/ResetConfirmationModal.tsx components/dashboard/LiveControlBoard.tsx components/dashboard/StyleGroupBoard.tsx components/dashboard/FontPicker.tsx` -> exit `0`.
- **Feel check**:
  - Open `Add Element`, `Group Into Row`, `Share Style With`, and `FontPicker`: each scales cleanly from its trigger corner (`160ms`) rather than popping from center.
  - Open `TextStyleModal` and `ResetConfirmationModal`: backdrop fades while dialog scales smoothly from `0.95` to `1` (`220ms`).
  - Set Chrome DevTools Animations playback to 10% and verify no `scale(0)` jump occurs.
- **Done when**: Zero dead `animate-in` / `zoom-in-95` classes remain in `components/dashboard/`.
