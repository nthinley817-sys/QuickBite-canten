import { useEffect } from "react";

const STAGGER_MS = 110; // gap between items that come into view together
const MAX_STEPS = 6;    // cap so a long batch doesn't keep the last item waiting

// Scroll-reveal for the whole app: any element marked data-reveal starts
// hidden and animates in the first time it scrolls into view. Items that
// enter together appear one after another in page order, so a section
// builds up step by step (heading, then text, then each card).
//
// Variants: data-reveal="" (slide up), "blur", "zoom", "pop", "left",
// "right", "fade". data-reveal-delay="300" sets a fixed delay in ms.
//
// Call once, near the root. A MutationObserver picks up elements that
// mount later (page changes, menus that finish loading), so pages don't
// need to wire anything up themselves.
//
// The "shown" flag is a data attribute, not a class, so React re-rendering
// an element's className can't hide it again.
export default function useScrollReveal() {
  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      document.documentElement.classList.add("reveal-off");
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          .forEach((el, i) => {
            const fixed = el.dataset.revealDelay;
            const delay = fixed != null ? Number(fixed) : Math.min(i, MAX_STEPS) * STAGGER_MS;
            el.style.setProperty("--reveal-delay", `${delay}ms`);
            el.dataset.revealed = "";
            io.unobserve(el);
          });
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );

    const watch = (node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches("[data-reveal]:not([data-revealed])")) io.observe(node);
      node.querySelectorAll("[data-reveal]:not([data-revealed])").forEach((el) => io.observe(el));
    };
    watch(document.body);
    const mo = new MutationObserver((mutations) => mutations.forEach((m) => m.addedNodes.forEach(watch)));
    mo.observe(document.body, { childList: true, subtree: true });

    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}
