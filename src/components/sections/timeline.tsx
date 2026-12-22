"use client";

import { motion, useMotionValueEvent, useScroll, type MotionStyle } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Logo } from "@/components/icon";
import { usePrefersReducedMotion } from "@/hooks/use-browser-state";
import { STORY, STORY_STATES } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Three alerts on a line of time. Scrolling fills the line, and each alert
 * lights up when the line reaches it. On phones the line is vertical; CSS
 * handles that, this component only supplies the progress (`--p`, 0 to 1).
 */
export function Timeline() {
  const t = useTranslations("Alerts");
  const ref = useRef<HTMLOListElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  // 0 when the top of the list is 72% down the screen,
  // 1 when 60% of the list has passed the 47% mark.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.72", "0.6 0.47"] });

  // Where each alert sits along the line, as a share of its length.
  const stops = useRef<number[]>([]);
  // Everything is lit until the page is measured, so it also reads well without JavaScript.
  const [lit, setLit] = useState<number>(STORY_STATES.length);

  const update = (progress: number) => {
    if (stops.current.length) setLit(stops.current.filter((stop) => progress >= stop).length);
  };

  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const measure = () => {
      const steps = Array.from(list.children) as HTMLElement[];
      const horizontal = steps.length > 1 && steps[1].offsetTop === steps[0].offsetTop;
      stops.current = steps.map(
        (step) =>
          (horizontal ? step.offsetLeft / list.offsetWidth : step.offsetTop / list.offsetHeight) +
          0.03,
      );
      const progress = scrollYProgress.get();
      setLit(stops.current.filter((stop) => progress >= stop).length);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [scrollYProgress]);

  useMotionValueEvent(scrollYProgress, "change", update);

  const count = reducedMotion ? STORY_STATES.length : lit;
  const style = { "--p": reducedMotion ? 1 : scrollYProgress } as unknown as MotionStyle;

  return (
    <motion.ol ref={ref} className="timeline" style={style}>
      {STORY_STATES.map((state, i) => (
        <li
          key={state}
          className={cn("step", i < count && "on")}
          style={{ "--c": STORY[state].color } as CSSProperties}
        >
          <i className="node" />
          <span className="tm">{STORY[state].time}</span>
          <h3>{t(`steps.${state}.heading`)}</h3>
          <div className="push">
            <Logo />
            <div className="grow">
              <div className="meta">
                <span>ANJATUMNER</span>
                <span>{STORY[state].time}</span>
              </div>
              <b>{t(`steps.${state}.title`)}</b>
              <p>{t(`steps.${state}.body`)}</p>
            </div>
          </div>
        </li>
      ))}
    </motion.ol>
  );
}
