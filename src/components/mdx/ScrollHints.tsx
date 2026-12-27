"use client";

import { useEffect } from "react";

/** Repère ce qui dépasse à droite (matrice, schéma, tableau) : le fondu de globals.css montre qu'on peut faire glisser. */
export default function ScrollHints() {
  useEffect(() => {
    const seen = new Set<HTMLElement>();
    const update = (element: HTMLElement) => {
      const hidden = element.scrollWidth - element.clientWidth;
      element.toggleAttribute("data-more", hidden - element.scrollLeft > 4);
      // Ce qui défile doit aussi pouvoir défiler au clavier.
      if (hidden > 4) element.tabIndex = 0;
    };
    const onScroll = (event: Event) => update(event.currentTarget as HTMLElement);
    const resize = new ResizeObserver((entries) => entries.forEach((entry) => update(entry.target as HTMLElement)));

    const scan = () =>
      document.querySelectorAll<HTMLElement>(".katex-display, .schema-canvas, .table-scroll").forEach((element) => {
        if (seen.has(element)) return;
        seen.add(element);
        resize.observe(element);
        element.addEventListener("scroll", onScroll, { passive: true });
      });
    scan();
    // Un corrigé déplié ajoute des formules après coup.
    const added = new MutationObserver(scan);
    added.observe(document.querySelector(".print-article") ?? document.body, { childList: true, subtree: true });

    return () => {
      resize.disconnect();
      added.disconnect();
      seen.forEach((element) => element.removeEventListener("scroll", onScroll));
    };
  }, []);
  return null;
}
