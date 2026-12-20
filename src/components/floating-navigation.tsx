import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

type NavigationItem = {
  to: "/estante" | "/grupos" | "/emprestimos" | "/admin";
  label: string;
  icon: LucideIcon;
};

/** Feedback starts at contact; aria-current always represents the committed page. */
export function FloatingNavigation({ items, pathname, mobile = false }: {
  items: readonly NavigationItem[];
  pathname: string;
  mobile?: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const status = useRouterState({ select: (state) => state.status });
  const [intent, setIntent] = useState<string | null>(null);
  const [indicator, setIndicator] = useState({ x: 0, width: 0, ready: false });
  useEffect(() => { setIntent(null); }, [pathname, status]);
  useLayoutEffect(() => {
    const element = nav.current;
    if (!element) return;
    let disposed = false;
    const measure = () => {
      if (disposed) return;
      const active = intent
        ? Array.from(element.querySelectorAll<HTMLElement>('a')).find((link) => link.dataset['destination'] === intent)
        : element.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active || !element.offsetWidth) { setIndicator((prev) => ({ ...prev, ready: false })); return; }
      setIndicator({ x: active.offsetLeft, width: active.offsetWidth, ready: true });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) if (child.tagName === "A") observer.observe(child);
    void document.fonts.ready.then(measure);
    return () => { disposed = true; observer.disconnect(); };
  }, [pathname, intent, items]);

  return (
    <nav ref={nav} aria-label={mobile ? "Principal no celular" : "Principal"}
      className={mobile ? "floating-dock md:hidden" : "floating-tabs hidden md:flex"}
      style={mobile ? { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` } : undefined}>
      <span aria-hidden="true" data-testid={mobile ? "mobile-nav-indicator" : "desktop-nav-indicator"}
        className="floating-indicator" style={{ width: indicator.width, transform: `translateX(${indicator.x}px)`, opacity: indicator.ready ? 1 : 0 }} />
      {items.map((item) => {
        const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
        return (
          <Link key={item.to} to={item.to} preload="intent" preloadDelay={0}
            data-destination={item.to} data-highlighted={intent ? intent === item.to : active}
            aria-current={active ? "page" : undefined}
            onPointerDown={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) setIntent(item.to); }}
            onPointerCancel={() => setIntent(null)}
            onPointerLeave={() => { if (status === "idle") setIntent(null); }}
            onBlur={() => { if (status === "idle") setIntent(null); }}
            onClick={(event) => {
              if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              setIntent(active ? null : item.to);
              if (mobile && !active && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && navigator.vibrate) {
                try { navigator.vibrate(8); } catch { /* Optional browser capability. */ }
              }
            }}
            className={mobile ? "floating-tab mobile-tab" : "floating-tab"}>
            <item.icon aria-hidden="true" className={mobile ? "size-5" : "size-4"} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
