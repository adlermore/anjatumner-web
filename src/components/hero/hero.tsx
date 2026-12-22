import { useMessages, useTranslations } from "next-intl";
import { Fragment, type CSSProperties } from "react";

import { Icon, Logo } from "@/components/icon";
import { StoreCta } from "@/components/store-cta";
import { splitWords, withMarks } from "@/lib/rich";
import { STORY, STORY_STATES } from "@/lib/site";

import { HeroDepth, HeroRoot, HeroStage, HeroStory, HeroTilt } from "./hero-client";
import { Phone } from "./phone";

/**
 * First screen: the promise, the download button and a phone that plays the
 * outage story. The entrance is CSS keyframes, so the headline never waits
 * for JavaScript.
 */
export function Hero() {
  const t = useTranslations("Hero");
  const alerts = useTranslations("Alerts");
  const { lines, facts, regions } = useMessages().Hero;

  // Every word slides up on its own, one after another across all lines.
  const words = lines.map((line) => splitWords(line));
  const firstWordOfLine = words.map((_, i) =>
    words.slice(0, i).reduce((count, line) => count + line.length, 0),
  );

  return (
    <HeroRoot>
      <div className="hero-bg" aria-hidden="true">
        <i className="g-base" />
        <i className="shade" />
        <i className="grain" />
      </div>

      <div className="wrap hero-grid">
        <div className="hero-text">
          <p className="eyebrow">
            <i />
            {t("eyebrow")}
          </p>
          <h1 className="hero-title">
            {words.map((line, l) => (
              <span className="l" key={l}>
                {line.map((word, w) => (
                  <Fragment key={w}>
                    {w > 0 ? " " : null}
                    <span className="w">
                      <span style={{ "--i": firstWordOfLine[l] + w } as CSSProperties}>
                        {withMarks(word)}
                      </span>
                    </span>
                  </Fragment>
                ))}
              </span>
            ))}
          </h1>
          <p className="lead">{t("lead")}</p>
          <StoreCta eager />
          <ul className="facts">
            {facts.map((fact) => (
              <li key={fact}>
                <Icon name="check" />
                {fact}
              </li>
            ))}
          </ul>
        </div>

        <div className="demo">
          <HeroStage>
            <i className="glow g-teal" />
            <i className="glow g-amber" />
            <i className="glow g-red" />
            <i className="bloom" />
            <svg className="halo" viewBox="0 0 256 256">
              <path className="arc" pathLength="1" d="M71 65A85 85 0 1 0 185 65" />
              <rect className="stem" x="114" y="38" width="28" height="70" rx="14" />
              <circle className="pip" cx="128" cy="141" r="15" />
            </svg>

            <HeroDepth className="orb el" depth={-26}>
              <span>
                <Icon name="bolt" />
              </span>
            </HeroDepth>
            <HeroDepth className="orb wa" depth={-42}>
              <span>
                <Icon name="drop" />
              </span>
            </HeroDepth>
            <HeroDepth className="orb ga" depth={-18}>
              <span>
                <Icon name="flame" />
              </span>
            </HeroDepth>

            <div className="phone-wrap">
              <HeroTilt>
                <Phone />
              </HeroTilt>
            </div>

            {/* The push notification that belongs to the current step. */}
            <HeroDepth className="notes" depth={20}>
              {STORY_STATES.map((state) => (
                <div
                  className="note"
                  key={state}
                  data-s={state}
                  style={{ "--c": STORY[state].color } as CSSProperties}
                >
                  <Logo />
                  <div className="grow">
                    <div className="meta">
                      <span>ANJATUMNER</span>
                      <span>{STORY[state].time}</span>
                    </div>
                    <b>{alerts(`steps.${state}.title`)}</b>
                    <p>{alerts(`steps.${state}.body`)}</p>
                  </div>
                </div>
              ))}
            </HeroDepth>
          </HeroStage>

          <HeroStory />
        </div>
      </div>

      <div className="marquee" aria-hidden="true">
        <div className="track">
          {[...regions, ...regions].map((region, i) => (
            <span key={i}>{region}</span>
          ))}
        </div>
      </div>
    </HeroRoot>
  );
}
