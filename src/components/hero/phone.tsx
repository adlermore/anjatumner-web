import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Icon } from "@/components/icon";
import { STORY, STORY_STATES, type StoryState } from "@/lib/site";

/**
 * One piece of the screen in its three versions (planned / off / back).
 * All three are in the markup; CSS shows the one that matches the hero's step.
 */
function PerState({ children }: { children: (state: StoryState) => ReactNode }) {
  return STORY_STATES.map((state) => (
    <span key={state} data-s={state}>
      {children(state)}
    </span>
  ));
}

/** The app's home screen, drawn in code so it is sharp and translated. */
export function Phone() {
  const t = useTranslations("Phone");
  const utility = useTranslations("Utility");
  const status = useTranslations("Status");

  const working = <span className="t">{t("ok")}</span>;
  const on = (
    <span className="chip ok">
      <Icon name="check" />
      {status("on")}
    </span>
  );

  return (
    <div className="phone">
      <div className="screen">
        <div className="sb">
          <span className="clock stk">
            <PerState>{(state) => STORY[state].time}</PerState>
          </span>
          <span className="island" />
          <span className="sig">
            <svg viewBox="0 0 18 12" width="17" height="11">
              <rect y="8" width="3" height="4" rx="1" />
              <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
              <rect x="10" y="3" width="3" height="9" rx="1" />
              <rect x="15" width="3" height="12" rx="1" />
            </svg>
            <i className="bat" />
          </span>
        </div>

        <div className="addr">
          <div className="pill g">
            <span className="dot">
              <Icon name="home" />
            </span>
            <span className="grow">
              <small>{t("home")}</small>
              <b>{t("address")}</b>
            </span>
            <Icon name="chev" />
          </div>
          <div className="bell g">
            <Icon name="bell" />
          </div>
        </div>

        <div className="now">
          <h3>{t("now")}</h3>
          <p className="stk">
            <PerState>{(state) => t(`summary.${state}`)}</PerState>
          </p>
        </div>

        <div className="row el g">
          <span className="tile">
            <Icon name="bolt" />
          </span>
          <span className="grow">
            <b>{utility("el")}</b>
            <span className="t stk">
              <PerState>{(state) => t(`electricity.${state}`)}</PerState>
            </span>
          </span>
          <span className="stk chips">
            <span className="chip plan" data-s="plan">
              <Icon name="cal" />
              {status("planned")}
            </span>
            <span className="chip off" data-s="off">
              {status("off")}
            </span>
            <span className="chip ok" data-s="back">
              <Icon name="check" />
              {status("on")}
            </span>
          </span>
        </div>

        <div className="row wa g">
          <span className="tile">
            <Icon name="drop" />
          </span>
          <span className="grow">
            <b>{utility("wa")}</b>
            {working}
          </span>
          {on}
        </div>

        <div className="row ga g">
          <span className="tile">
            <Icon name="flame" />
          </span>
          <span className="grow">
            <b>{utility("ga")}</b>
            {working}
          </span>
          {on}
        </div>

        <div className="soon">
          <div className="cap">
            <span>{t("soon")}</span>
            <b>{t("all")}</b>
          </div>
          <div className="row sm g">
            <span className="tile">
              <Icon name="bolt" />
            </span>
            <span className="grow">
              <b>{t("upcoming")}</b>
              <span className="t">{t("upcomingTime")}</span>
            </span>
            <Icon name="chev" />
          </div>
        </div>

        <p className="upd">
          {t("updated")}{" "}
          <span className="stk">
            <PerState>{(state) => STORY[state].time}</PerState>
          </span>
        </p>

        <div className="tabs g">
          <div className="on">
            <Icon name="home" />
            <span>{t("tabs.home")}</span>
          </div>
          <div className="mid">
            <span className="dot">
              <Icon name="bolt" />
            </span>
            <span>{t("tabs.outages")}</span>
          </div>
          <div>
            <Icon name="sliders" />
            <span>{t("tabs.settings")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
