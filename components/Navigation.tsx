"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./Art";
export function Menu({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    function outside(e: Event) {
      if (menu && !(e.target instanceof Node && menu.contains(e.target)))
        menu.open = false;
    }
    document.addEventListener("click", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  return (
    <details
      className="menu"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
      onClick={(e) => {
        if (e.target instanceof HTMLAnchorElement) e.currentTarget.open = false;
      }}
    >
      <summary aria-label="Menu">
        <Icon name="menu" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
