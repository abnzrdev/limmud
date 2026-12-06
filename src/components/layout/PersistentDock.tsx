import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

// Keep the portal target stable while moving its host so editors and PTYs stay mounted.
export function PersistentDock({
  target,
  children,
}: {
  target: HTMLElement | null;
  children: ReactNode;
}) {
  const [host] = useState(() => document.createElement("div"));
  const [fallback, setFallback] = useState<HTMLDivElement | null>(null);
  const focused = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const destination = target ?? fallback;
    if (!destination) return;
    host.className = "persistent-dock-host";
    destination.appendChild(host);
    focused.current?.focus({ preventScroll: true });
    focused.current = null;
    return () => {
      focused.current = host.contains(document.activeElement)
        ? (document.activeElement as HTMLElement)
        : null;
      host.remove();
    };
  }, [target, fallback, host]);
  return (
    <>
      <div ref={setFallback} className="persistent-dock-slot" />
      {createPortal(children, host)}
    </>
  );
}
