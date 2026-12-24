import type { Utility } from "@/lib/site";

import { DAY, dayOf, dayStart, HOUR, MINUTE } from "./timing";
import type { LoadedFeed, Outage, OutageKind, OutageSource, RegionId } from "./types";

/**
 * Example outages, for building and showing the page while the server has no
 * outage list yet. The wording copies real notices; the places and times are
 * invented, and the times move with the clock so there is always something
 * running and something planned. The page marks this list as an example.
 */

/** When an example outage happens, relative to the moment the list is made. */
type When =
  /** Running: started `ago` hours ago; ends in `left` hours, or end unknown. */
  | { running: number; left: number | null }
  /** An emergency whose promised end passed `late` hours ago. */
  | { started: number; late: number }
  /** Planned: `day` days from today, from `from` to `to` o'clock in Yerevan. */
  | { day: number; from: number; to: number };

type Example = {
  utility: Utility;
  kind: OutageKind;
  regionId: RegionId;
  region: string;
  addresses: string[];
  when: When;
  affected?: number;
};

const yerevan = (district: string) => `Երևանի ${district} վարչական շրջան`;

const EXAMPLES: Example[] = [
  /* ---- running now: emergencies */
  {
    utility: "el",
    kind: "emergency",
    regionId: "arabkir",
    region: yerevan("Արաբկիր"),
    addresses: ["Կոմիտասի պողոտա 41, 43, 45", "Ն. Տիգրանյան փողոց", "Հր. Քոչարի փողոց 12-20"],
    when: { running: 1.5, left: 1.5 },
    affected: 640,
  },
  {
    utility: "wa",
    kind: "emergency",
    regionId: "kentron",
    region: yerevan("Կենտրոն"),
    addresses: [
      "Մոսկովյան 27 շենք",
      "Տերյան 57, 59 շենքեր",
      "Սայաթ-Նովայի պողոտա 1, 3, 5, 7",
      "Բայրոնի փողոց",
    ],
    when: { running: 0.75, left: 2 },
  },
  {
    utility: "ga",
    kind: "emergency",
    regionId: "shengavit",
    region: yerevan("Շենգավիթ"),
    addresses: ["Արշակունյաց պողոտա 133-139", "Մանանդյան փողոց 31, 33"],
    when: { running: 2, left: null },
    affected: 212,
  },
  {
    utility: "el",
    kind: "emergency",
    regionId: "kotayk",
    region: "Կոտայքի մարզ",
    addresses: ["ք. Աբովյան, Հանրապետության պողոտա 2-18", "Սարալանջի փողոց"],
    when: { running: 3, left: null },
  },
  {
    utility: "wa",
    kind: "emergency",
    regionId: "lori",
    region: "Լոռու մարզի Վանաձոր քաղաք",
    addresses: ["Տիգրան Մեծի պողոտա 20-34", "Վարդանանց փողոց 86-104", "Աղայան փողոց"],
    when: { running: 1, left: 3 },
    affected: 1180,
  },
  {
    utility: "el",
    kind: "emergency",
    regionId: "erebuni",
    region: yerevan("Էրեբունի"),
    addresses: ["Սասունցի Դավթի փողոց 80-94", "Խաղաղ Դոնի փողոց 21, 23, 25"],
    when: { started: 5, late: 1.5 },
  },
  {
    utility: "wa",
    kind: "emergency",
    regionId: "tavush",
    region: "Տավուշի մարզի Նոյեմբերյան քաղաք",
    addresses: [
      "Շիրազի փողոց",
      "Բարեկամության փողոց",
      "Նալբանդյան փողոց",
      "Զորավար Անդրանիկի փողոց",
    ],
    when: { started: 6, late: 0.5 },
  },

  /* ---- running now: planned work under way */
  {
    utility: "el",
    kind: "planned",
    regionId: "nor_nork",
    region: yerevan("Նոր Նորք"),
    addresses: ["Գայի պողոտա 12-20", "Մոլդովական փողոց 2/1, 4, 6", "Բակունցի փողոց 1-9"],
    when: { running: 2, left: 2.5 },
    affected: 930,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "malatia_sebastia",
    region: yerevan("Մալաթիա-Սեբաստիա"),
    addresses: ["Սեբաստիա փողոց 22-40", "Րաֆֆու փողոց 59-75", "Անդրանիկի փողոց 148"],
    when: { running: 3, left: 4 },
  },
  {
    utility: "ga",
    kind: "planned",
    regionId: "shirak",
    region: "Շիրակի մարզի Գյումրի քաղաք",
    addresses: ["Շիրակացու փողոց 40-68", "Գորկու փողոց", "Խրիմյան Հայրիկի փողոց 12-30"],
    when: { running: 4, left: 5 },
    affected: 2400,
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "ararat",
    region: "Արարատի մարզի Արտաշատ քաղաք",
    addresses: ["Օգոստոսի 23-ի փողոց 60-88", "Իսակովի փողոց", "Շահումյան փողոց 2-14"],
    when: { running: 1, left: 3 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "ajapnyak",
    region: yerevan("Աջափնյակ"),
    addresses: ["Հալաբյան փողոց 31-47", "Բաշինջաղյան փողոց 181-193", "Մարգարյան փողոց 23"],
    when: { running: 2.5, left: 1 },
  },

  /* ---- planned: today and tomorrow */
  {
    utility: "el",
    kind: "planned",
    regionId: "kentron",
    region: yerevan("Կենտրոն"),
    addresses: ["Վրացյան փողոց 84/1, 86 շենքեր", "Կորյունի փողոց 1, 3", "Նար-Դոսի փողոց 2-38"],
    when: { day: 0, from: 21, to: 23 },
    affected: 410,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "davtashen",
    region: yerevan("Դավթաշեն"),
    addresses: ["Դավթաշեն 1-ին թաղամաս 2-17 շենքեր", "Տիգրան Պետրոսյան փողոց 37-49"],
    when: { day: 0, from: 22, to: 24 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "shengavit",
    region: yerevan("Շենգավիթ"),
    addresses: ["Արշակունյաց պողոտա 135, 330", "Բագրատունյաց փողոց 12-18", "Շիրակի փողոց 2-10"],
    when: { day: 1, from: 10, to: 12 },
    affected: 780,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "arabkir",
    region: yerevan("Արաբկիր"),
    addresses: ["Կոմիտասի պողոտա 1-15", "Վաղարշյան փողոց 12-24", "Գյուլբենկյան փողոց 29-41"],
    when: { day: 1, from: 11, to: 17 },
    affected: 1520,
  },
  {
    utility: "ga",
    kind: "planned",
    regionId: "nor_nork",
    region: yerevan("Նոր Նորք"),
    addresses: ["Գայի պողոտա 12-20", "Նանսենի փողոց 1-11", "Նոր Նորքի 2-րդ զանգված 14-22 շենքեր"],
    when: { day: 1, from: 9, to: 21 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "kanaker_zeytun",
    region: yerevan("Քանաքեռ-Զեյթուն"),
    addresses: ["Ռուբինյանց փողոց 2-15", "Դավիթ Անհաղթի փողոց 10, 12", "Ուլնեցու փողոց 56-70"],
    when: { day: 1, from: 11, to: 15 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "lori",
    region: "Լոռու մարզի Վանաձոր քաղաք",
    addresses: ["Տիգրան Մեծի պողոտա 20-34", "Բաղրամյան փողոց 1-17", "Մյասնիկյան փողոց"],
    when: { day: 1, from: 11, to: 15 },
    affected: 1900,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "armavir",
    region: "Արմավիրի մարզի Արմավիր քաղաք",
    addresses: ["Ջիվանու փողոց 5-11", "Շահումյան փողոց 40-62", "Աբովյան փողոց 1-25"],
    when: { day: 1, from: 10, to: 18 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "gegharkunik",
    region: "Գեղարքունիքի մարզի Սևան քաղաք",
    addresses: ["Նաիրյան փողոց 150-172", "Սայաթ-Նովայի փողոց", "Շահումյան փողոց 1-9"],
    when: { day: 1, from: 12, to: 16 },
  },
  {
    utility: "ga",
    kind: "planned",
    regionId: "kotayk",
    region: "Կոտայքի մարզի Հրազդան քաղաք",
    addresses: ["Միկրոշրջան թաղամաս 1-38 շենքեր", "Կենտրոն թաղամաս, Սպանդարյան փողոց"],
    when: { day: 1, from: 10, to: 17 },
    affected: 3100,
  },

  /* ---- planned: the rest of the week */
  {
    utility: "el",
    kind: "planned",
    regionId: "avan",
    region: yerevan("Ավան"),
    addresses: [
      "Խուդյակովի փողոց 62-80",
      "Ավան, Դուրյան թաղամաս 1-25 շենքեր",
      "Իսահակյան թաղամաս 10-18",
    ],
    when: { day: 2, from: 10, to: 14 },
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "erebuni",
    region: yerevan("Էրեբունի"),
    addresses: ["Էրեբունու փողոց 15-29", "Ռոստովյան փողոց 2-18", "Ազատամարտիկների պողոտա 70-86"],
    when: { day: 2, from: 9, to: 16 },
    affected: 860,
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "malatia_sebastia",
    region: yerevan("Մալաթիա-Սեբաստիա"),
    addresses: ["Րաֆֆու փողոց 23-41", "Օհանովի փողոց 12-28", "Շերամի փողոց 60-104"],
    when: { day: 2, from: 11, to: 16 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "syunik",
    region: "Սյունիքի մարզի Կապան քաղաք",
    addresses: ["Շահումյան փողոց 20-36", "Բաղաբերդ թաղամաս 1-12 շենքեր", "Գարեգին Նժդեհի փողոց"],
    when: { day: 2, from: 10, to: 15 },
    affected: 1340,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "aragatsotn",
    region: "Արագածոտնի մարզի Աշտարակ քաղաք",
    addresses: ["Նարեկացու փողոց 30-58", "Երևանյան փողոց 2-22", "Սիսակյան փողոց"],
    when: { day: 2, from: 10, to: 19 },
  },
  {
    utility: "ga",
    kind: "planned",
    regionId: "ajapnyak",
    region: yerevan("Աջափնյակ"),
    addresses: ["Լենինգրադյան փողոց 2-22", "Շինարարների փողոց 9-31", "Ֆուչիկի փողոց 17-25"],
    when: { day: 3, from: 10, to: 18 },
    affected: 1750,
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "nubarashen",
    region: yerevan("Նուբարաշեն"),
    addresses: ["Նուբարաշեն 9-րդ փողոց 1-23", "Նուբարաշեն 11-րդ փողոց"],
    when: { day: 3, from: 11, to: 14 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "vayots_dzor",
    region: "Վայոց ձորի մարզի Եղեգնաձոր քաղաք",
    addresses: ["Մոմիկի փողոց 2-30", "Շահումյան փողոց", "Երևանյան փողոց 1-13"],
    when: { day: 3, from: 10, to: 16 },
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "shirak",
    region: "Շիրակի մարզի Գյումրի քաղաք",
    addresses: ["Տիգրան Մեծի պողոտա 1-27", "Ղանդիլյան փողոց 10-34", "Անի թաղամասի 11-րդ փողոց"],
    when: { day: 3, from: 9, to: 18 },
    affected: 4200,
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "nork_marash",
    region: yerevan("Նորք-Մարաշ"),
    addresses: ["Արմենակյան փողոց 110-146", "Նորքի այգիներ 220-268", "Գ. Հովսեփյան փողոց 20"],
    when: { day: 4, from: 10, to: 13 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "tavush",
    region: "Տավուշի մարզի Իջևան քաղաք",
    addresses: ["Անկախության փողոց 1-19", "Վալանսի փողոց 4-22", "Թավրիզյան փողոց"],
    when: { day: 4, from: 11, to: 15 },
    affected: 990,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "kentron",
    region: yerevan("Կենտրոն"),
    addresses: [
      "Մաշտոցի պողոտա 2-20",
      "Աբովյան փողոց 20-36",
      "Պուշկինի փողոց 31-47",
      "Թումանյան փողոց 8-22",
    ],
    when: { day: 4, from: 23, to: 30 },
    affected: 5600,
  },
  {
    utility: "ga",
    kind: "planned",
    regionId: "armavir",
    region: "Արմավիրի մարզի Վաղարշապատ քաղաք",
    addresses: ["Մաշտոցի փողոց 30-78", "Արարատյան փողոց", "Նալբանդյան փողոց 1-24"],
    when: { day: 5, from: 10, to: 17 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "davtashen",
    region: yerevan("Դավթաշեն"),
    addresses: ["Պարիս Հերունու փողոց 20-41", "Աղաբաբյան փողոց 3-9"],
    when: { day: 5, from: 11, to: 14 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "gegharkunik",
    region: "Գեղարքունիքի մարզի Գավառ քաղաք",
    addresses: ["Ազատության փողոց 10-40", "Բոշնաղյան փողոց 1-33", "Գրիգոր Լուսավորիչ փողոց"],
    when: { day: 5, from: 10, to: 16 },
    affected: 1210,
  },
  {
    utility: "wa",
    kind: "planned",
    regionId: "kotayk",
    region: "Կոտայքի մարզի Չարենցավան քաղաք",
    addresses: ["Խանջյան փողոց 2-18", "6-րդ թաղամաս 1-15 շենքեր", "Երիտասարդության փողոց"],
    when: { day: 6, from: 10, to: 18 },
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "arabkir",
    region: yerevan("Արաբկիր"),
    addresses: ["Բաղրամյան պողոտա 50-78", "Քեռու փողոց 2-14", "Ա. Խաչատրյան փողոց 12-26"],
    when: { day: 6, from: 11, to: 15 },
    affected: 1430,
  },
  {
    utility: "el",
    kind: "planned",
    regionId: "syunik",
    region: "Սյունիքի մարզի Գորիս քաղաք",
    addresses: ["Մաշտոցի փողոց 60-112", "Անկախության փողոց 2-30", "Սյունիքի փողոց"],
    when: { day: 7, from: 10, to: 15 },
  },
];

const SOURCES: Record<Utility, { planned: OutageSource; emergency: OutageSource; url: string }> = {
  el: {
    planned: "enaPlanned",
    emergency: "enaEmergency",
    url: "https://www.ena.am/Info.aspx?id=5&lang=1",
  },
  wa: { planned: "veoliaJur", emergency: "veoliaJur", url: "https://t.me/s/VeoliaJur" },
  ga: {
    planned: "gazpromArmenia",
    emergency: "gazpromArmenia",
    url: "https://t.me/s/gazpromarmenianotice",
  },
};

/** The app's rules: an open end counts as 12 hours, a late repair stays 6 more. */
const OPEN_ENDED = 12 * HOUR;
const OVERRUN_GRACE = 6 * HOUR;

function times(when: When, kind: OutageKind, now: number) {
  // Notices give round times, so the example clock is rounded to half an hour.
  const clock = Math.floor(now / (30 * MINUTE)) * 30 * MINUTE;
  const today = dayStart(dayOf(now));

  let startsAt: number;
  let endsAt: number | null;
  if ("running" in when) {
    startsAt = clock - when.running * HOUR;
    endsAt = when.left === null ? null : clock + 30 * MINUTE + when.left * HOUR;
  } else if ("started" in when) {
    startsAt = clock - when.started * HOUR;
    endsAt = clock - when.late * HOUR;
  } else {
    // "Today" examples must still be ahead of the clock: late in the evening
    // they move to tomorrow.
    const day = when.day === 0 && today + when.from * HOUR <= now ? 1 : when.day;
    startsAt = today + day * DAY + when.from * HOUR;
    endsAt = today + day * DAY + when.to * HOUR;
  }

  const shownUntil =
    endsAt === null
      ? startsAt + OPEN_ENDED
      : kind === "emergency"
        ? endsAt + OVERRUN_GRACE
        : endsAt;
  return { startsAt, endsAt, effectiveStart: startsAt, shownUntil };
}

export function demoFeed(now: number): LoadedFeed {
  const items: Outage[] = EXAMPLES.map((example, index) => ({
    id: `demo-${index + 1}`,
    utility: example.utility,
    kind: example.kind,
    source: SOURCES[example.utility][example.kind],
    regionId: example.regionId,
    region: example.region,
    title: null,
    addresses: example.addresses.join(", "),
    addressEntries: example.addresses,
    affectedCount: example.affected ?? null,
    sourceUrl: SOURCES[example.utility].url,
    ...times(example.when, example.kind, now),
  }));

  items.sort((a, b) => (a.effectiveStart ?? Infinity) - (b.effectiveStart ?? Infinity));
  return {
    status: "ok",
    demo: true,
    serverTime: now,
    freshAt: { el: now - 4 * MINUTE, wa: now - 4 * MINUTE, ga: now - 6 * MINUTE },
    items,
  };
}
