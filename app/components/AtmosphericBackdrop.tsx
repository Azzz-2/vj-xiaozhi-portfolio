"use client";

import { useEffect, useRef } from "react";

export default function AtmosphericBackdrop() {
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const backdrop = backdropRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (!backdrop || reduceMotion.matches) return;

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let scrollY = window.scrollY;

    const render = () => {
      backdrop.style.setProperty("--stage-x", `${pointerX * 18}px`);
      backdrop.style.setProperty("--stage-y", `${pointerY * 12}px`);
      backdrop.style.setProperty("--stage-scroll", `${Math.min(scrollY * 0.035, 72)}px`);
      frame = 0;
    };

    const scheduleRender = () => {
      if (!frame) frame = window.requestAnimationFrame(render);
    };

    const handlePointer = (event: PointerEvent) => {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
      scheduleRender();
    };

    const handleScroll = () => {
      scrollY = window.scrollY;
      scheduleRender();
    };

    window.addEventListener("pointermove", handlePointer, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    scheduleRender();

    return () => {
      window.removeEventListener("pointermove", handlePointer);
      window.removeEventListener("scroll", handleScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div aria-hidden="true" className="atmospheric-backdrop" ref={backdropRef}>
      <div className="atmosphere-grid" />
      <div className="atmosphere-beam atmosphere-beam-wide" />
      <div className="atmosphere-beam atmosphere-beam-narrow" />
      <div className="atmosphere-horizon" />
      <div className="atmosphere-index">
        <span>VIS / 03</span>
        <span>LIVE SIGNAL</span>
      </div>
    </div>
  );
}
