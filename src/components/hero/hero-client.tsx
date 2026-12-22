"use client";

import {
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useTranslations } from "next-intl";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";

import {
  useFinePointer,
  useNearViewport,
  usePageVisible,
  usePrefersReducedMotion,
} from "@/hooks/use-browser-state";
import { STORY, STORY_STATES, STORY_STEP_MS } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The interactive half of the hero.
 *
 * The phone tells one story in three steps: an outage is planned, the power
 * goes off, the power is back. `HeroRoot` owns the current step and writes it
 * to `data-state` on the section; everything that changes with the step is
 * plain CSS keyed on that attribute (src/styles/hero.css). The markup inside
 * stays server-rendered and is passed in as children.
 */

/** Wait for the entrance animation before the story starts moving. */
const ENTRANCE_MS = 2400;

/** Soft, slightly lazy follow for the pointer: decoration, not a control. */
const FOLLOW = { stiffness: 60, damping: 16, mass: 1 };

type HeroContextValue = {
  index: number;
  /** Changes every time a step (re)starts, so its progress bar restarts too. */
  run: number;
  playing: boolean;
  go: (index: number) => void;
  setStageVisible: (visible: boolean) => void;
  /** Eased pointer position inside the hero, from -0.5 to 0.5. */
  x: MotionValue<number>;
  y: MotionValue<number>;
};

const HeroContext = createContext<HeroContextValue | null>(null);

function useHero(): HeroContextValue {
  const value = use(HeroContext);
  if (!value) throw new Error("Hero parts must be rendered inside <HeroRoot>.");
  return value;
}

export function HeroRoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const near = useNearViewport(ref);
  const reducedMotion = usePrefersReducedMotion();
  const finePointer = useFinePointer();
  const pageVisible = usePageVisible();

  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [started, setStarted] = useState(false);
  const [stageVisible, setStageVisible] = useState(true);
  const playing = started && stageVisible && pageVisible && !reducedMotion;

  useEffect(() => {
    const timer = setTimeout(() => setStarted(true), ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, []);

  // Advance on a timer; any change (a click, a pause) starts the step again.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setIndex((current) => (current + 1) % STORY_STATES.length);
      setRun((current) => current + 1);
    }, STORY_STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, index, run]);

  const go = useCallback((next: number) => {
    setIndex(next);
    setRun((current) => current + 1);
  }, []);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, FOLLOW);
  const y = useSpring(pointerY, FOLLOW);
  const follows = finePointer && !reducedMotion;

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - box.left) / box.width - 0.5);
    pointerY.set((event.clientY - box.top) / box.height - 0.5);
  };
  const onPointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const context = useMemo(
    () => ({ index, run, playing, go, setStageVisible, x, y }),
    [index, run, playing, go, x, y],
  );

  return (
    <section
      ref={ref}
      className={cn("hero", !near && "paused")}
      data-state={STORY_STATES[index]}
      data-nav=""
      onPointerMove={follows ? onPointerMove : undefined}
      onPointerLeave={follows ? onPointerLeave : undefined}
    >
      <HeroContext value={context}>{children}</HeroContext>
    </section>
  );
}

/** The phone and its lights. The story only plays while this is on screen. */
export function HeroStage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.25 });
  const { setStageVisible } = useHero();

  useEffect(() => setStageVisible(visible), [visible, setStageVisible]);

  return (
    <div ref={ref} className="stage" aria-hidden="true">
      {children}
    </div>
  );
}

/** Turns the phone a few degrees towards the pointer. */
export function HeroTilt({ children }: { children: ReactNode }) {
  const { x, y } = useHero();
  const rotateX = useTransform(y, (value) => -value * 7);
  const rotateY = useTransform(x, (value) => value * 9);
  const transform = useMotionTemplate`perspective(1400px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotate(3.5deg)`;

  return (
    <motion.div className="tilt" style={{ transform }}>
      {children}
    </motion.div>
  );
}

/** A layer that drifts with the pointer; a bigger `depth` moves further. */
export function HeroDepth({
  depth,
  className,
  children,
}: {
  depth: number;
  className?: string;
  children: ReactNode;
}) {
  const hero = useHero();
  const x = useTransform(hero.x, (value) => value * depth);
  const y = useTransform(hero.y, (value) => value * depth);

  return (
    <motion.div className={className} style={{ x, y }}>
      {children}
    </motion.div>
  );
}

/** Three buttons under the phone: they show the step and let you jump to one. */
export function HeroStory() {
  const t = useTranslations("Hero");
  const { index, run, playing, go } = useHero();

  return (
    <div className="story" role="group" aria-label={t("storyLabel")}>
      {STORY_STATES.map((state, i) => {
        const current = i === index;
        return (
          <button
            key={state}
            type="button"
            aria-pressed={current}
            className={cn(current && playing && "run")}
            style={{ "--c": STORY[state].color, "--dur": `${STORY_STEP_MS}ms` } as CSSProperties}
            onClick={() => go(i)}
          >
            <b>{STORY[state].time}</b>
            <span>{t(`story.${state}`)}</span>
            {/* A new key restarts the progress animation. */}
            <i key={current ? run : "idle"} />
          </button>
        );
      })}
    </div>
  );
}
