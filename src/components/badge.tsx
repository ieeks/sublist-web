"use client";

import { useEffect, useState } from "react";

import { initials, loadedLogo, loadLogo } from "@/lib/logos";

/** Rerenders when a logo arrives. The logos themselves stay in lib/logos. */
export function useLogos(items: Array<{ logoKey: string; name: string }>): number {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(items.map(({ logoKey, name }) => [logoKey, name]));
  useEffect(() => {
    let active = true;
    for (const [logoKey, name] of JSON.parse(key) as Array<[string, string]>) {
      if (loadedLogo(logoKey, name) === undefined) loadLogo(logoKey, name).then(() => { if (active) setVersion(n => n + 1); });
    }
    return () => { active = false; };
  }, [key]);
  return version;
}

/** Decorative: the name always stands next to it. */
export function Badge({ logoKey, name, size = 28 }: { logoKey: string; name: string; size?: number }) {
  useLogos([{ logoKey, name }]);
  const logo = loadedLogo(logoKey, name);
  return (
    <span className="badge" style={{ width: size, height: size, borderRadius: size * 0.26, fontSize: size * 0.42 }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo ? <img src={logo.src} alt="" draggable={false} /> : logo === null && <i>{initials(name)}</i>}
    </span>
  );
}

/** Up to three logos of one day, fanned out. */
export function BadgeStack({ plans, size }: { plans: Array<{ id: string; logoKey: string; name: string }>; size: number }) {
  return (
    <span className="stack" style={{ width: size, height: size }}>
      {plans.slice(0, 3).map((plan, index) => (
        <span key={plan.id} style={{ zIndex: 3 - index, transform: stackTransform(plans.length, index, size) }}>
          <Badge logoKey={plan.logoKey} name={plan.name} size={size} />
        </span>
      )).reverse()}
    </span>
  );
}

function stackTransform(count: number, index: number, size: number): string {
  const { x, y, degrees } = stackPlacement(count, index, size);
  return `translate(${x}px, ${y}px) rotate(${degrees}deg)`;
}

export function stackPlacement(count: number, index: number, size: number) {
  return count > 1
    ? { x: (index - 1) * size * 0.18, y: (1 - index) * 1.5, degrees: index * 12 - 9 }
    : { x: 0, y: 0, degrees: -7 };
}
