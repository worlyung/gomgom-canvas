import { useState, useEffect, useRef, useMemo } from "react";
import {
  cardId,
  imageFrom,
  type Artwork,
  makeCard,
  readPhoto,
  layoutText,
  drawCard,
  type CardDeck,
  type CardText,
  type NewsCard,
} from "@/lib/cardnews";
import { Picker, prepare } from "./carousel-builder";
import { visualParts } from "@/lib/card-visual-parts";
import {
  analyzeVisual,
  applyVisual,
  type CoverMode,
} from "@/lib/card-event-design";
import type { Setup } from "@/lib/card-collections";
import { PresetGallery } from "./card-preset-gallery";
import { sets, setGroups, setPages } from "@/lib/card-series-sets";
import { paints } from "@/lib/card-motifs";
import {
  basicCard,
  basicPages,
  basics,
  category,
  categories,
  imageSlot,
  landscape,
} from "@/lib/card-basics";
import { signatures, signatureCard, samples } from "@/lib/card-signatures";
import { collectionFace, editorial } from "@/lib/card-editorial";
import { sans as bodyFace, sharedFonts } from "@/lib/card-fonts";
import { ensureLocalFont } from "@/lib/local-fonts";
import s from "./cardnews-studio.module.css";

import {
  composePage,
  compositions,
  purposes,
  usesPhoto,
} from "@/lib/card-composition";
type Page = {
  heading: string;
  body: string;
  photo?: string;
  purpose?: string;
  composition?: string;
};
type Style = {
  layout: "split" | "full" | "type";
  center: boolean;
  serif: boolean;
  light: boolean;
};
type Palette = { ink: string; paper: string };
const base = { ink: "#101821", paper: "#fff9ed" };
const first: Page[] = [
  {
    heading: "이달의 소식",
    body: "새로 시작하는 프로젝트와 참여 일정을 소개합니다.",
  },
  {
    heading: "새 프로젝트",
    body: "우리 동네의 오래된 가게를 찾아가 주인과 손님들의 이야기를 기록합니다.",
  },
  {
    heading: "함께 기록해요",
    body: "오래 간직해 온 동네 사진과 그날의 이야기를 들려주세요.",
  },
  {
    heading: "참여 방법",
    body: "프로필 링크에서 사진과 사연을 보내실 수 있습니다.",
  },
];
function eventPages(brand: string, seed?: Setup): Page[] {
  return [
    {
      heading: seed?.title || brand.trim() || "행사명",
      body: seed?.artist || "",
      purpose: "표지",
    },
    { heading: "행사 소개", body: "", purpose: "본문", photo: seed?.photo },
    { heading: "주요 프로그램", body: "", purpose: "프로그램" },
    { heading: "참여 안내", body: seed?.info || "", purpose: "관람 안내" },
  ];
}
function build(
  pages: Page[],
  brand: string,
  style: Style,
  palette: Palette,
  poster?: string,
  theme?: NewsCard["seriesColors"],
  font?: string,
): CardDeck {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const cards = pages.map(({ heading, body, photo }, i) => {
    const card = makeCard(),
      cover = pages[i].purpose ? pages[i].purpose === "표지" : i === 0,
      type = !pages[i].composition && style.layout === "type";
    const art = cover && poster;
    const full = !art && !type && photo && style.layout === "full";
    const dark =
      full || (!cover && i === pages.length - 1 ? style.light : !style.light);
    const bg = dark ? palette.ink : palette.paper,
      fg = full ? "#ffffff" : dark ? palette.paper : palette.ink;
    const accent = full ? "#ffe49d" : dark ? "#ffce78" : "#a53121";
    card.background = bg;
    card.accent = accent;
    card.typeOnly = type || (!art && !photo);
    card.shade = full ? 53 : 0;
    card.texts = [];
    card.frame = { x: 0, y: 0, width: 1080, height: 1350, fit: false };
    const align = style.center ? "center" : "left";
    function line(
      role: string,
      text: string,
      x: number,
      y: number,
      width: number,
      size: number,
      maxH: number,
      color = fg,
      face = bodyFace,
      a: CardText["align"] = align,
      bold = false,
    ) {
      const t: CardText = {
        role,
        id: cardId(),
        text,
        x,
        y,
        width,
        size,
        color,
        fontFamily: face,
        align: a,
        bold,
        wrapWords: true,
      };
      while (t.size > 18 && layoutText(ctx, t).height > maxH) t.size--;
      if (layoutText(ctx, t).height > maxH)
        throw Error(i + 1 + "장 문구가 너무 깁니다. 내용을 나눠 주세요.");
      card.texts.push(t);
      return y + layoutText(ctx, t).height;
    }
    const display =
      font || (style.serif ? "터담 나눔명조" : bodyFace + " 볼드");
    if (art) {
      card.photo = art;
      card.frame = { x: 468, y: 175, width: 548, height: 780, fit: true };
    } else if (photo && !type) {
      card.photo = photo;
      if (!full)
        card.frame = { x: 0, y: 0, width: 1080, height: 674, fit: false };
    }
    const split = card.photo && !art && !full;
    const pad = 68;
    line(
      "행사명",
      brand,
      pad,
      split ? 734 : 68,
      805,
      30,
      78,
      split ? accent : fg,
      bodyFace,
      "left",
      true,
    );
    line(
      "쪽수",
      String(i + 1).padStart(2, "0") +
        " / " +
        String(pages.length).padStart(2, "0"),
      879,
      split ? 734 : 68,
      133,
      29,
      56,
      fg,
      bodyFace,
      "right",
    );
    if (art) {
      line("제목", heading, pad, 320, 368, 128, 550, accent, display);
      line("본문", body, pad, 1030, 944, 43, 198);
    } else if (split) {
      const end = line("제목", heading, pad, 823, 944, 94, 211, fg, display);
      line("본문", body, pad, end + 24, 944, 42, 1228 - end - 24);
    } else {
      const y = full ? 690 : cover ? 356 : 319;
      if (!full && type && i > 0 && i < pages.length - 1)
        line(
          "분류",
          "NOTE   " + String(i).padStart(2, "0"),
          pad,
          211,
          944,
          29,
          55,
          accent,
          bodyFace,
          align,
          true,
        );
      const end = line(
        "제목",
        heading,
        pad,
        y,
        944,
        cover ? 133 : 111,
        full ? 314 : 465,
        fg,
        display,
      );
      line(
        "본문",
        body,
        pad,
        end + 56,
        944,
        full ? 41 : 46,
        1228 - end - 56,
        fg,
      );
    }
    card.purpose =
      pages[i].purpose ||
      (cover ? "표지" : i === pages.length - 1 ? "마무리" : "본문");
    if (theme) {
      card.seriesColors = theme;
      card.accent = theme.accent;
      card.background = theme.back;
      for (const t of card.texts) t.color = full ? "#ffffff" : theme.ink;
    }
    if (art && pages[i].composition) {
      const page = composePage(card, pages[i].composition!);
      if (page.typeOnly || page.shade) return card;
      page.frame!.fit = true;
      return page;
    }
    return pages[i].composition
      ? composePage(card, pages[i].composition!)
      : card;
  });
  return {
    name: (brand + " · " + pages[0].heading.replace(/\s+/g, " ")).slice(0, 85),
    version: 1,
    cards,
  };
}
function Tile({
  card,
  index,
  total,
  fail,
}: {
  card: NewsCard;
  index: number;
  total: number;
  fail: (m: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const c = document.createElement("canvas");
    c.width = 432;
    c.height = 540;
    drawCard(c, card, index + 1, total)
      .then(() => {
        if (live) ref.current?.getContext("2d")?.drawImage(c, 0, 0);
      })
      .catch(() => {
        if (live) fail("카드 미리보기를 확인해 주세요.");
      });
    return () => {
      live = false;
    };
  }, [card, index, total, fail]);
  return <canvas ref={ref} width={432} height={540} />;
}
export function SeriesPicker({
  browse = false,
  seed,
  initial,
  busy,
  close,
  onPick,
}: {
  browse?: boolean;
  seed?: Setup;
  initial: string;
  busy: boolean;
  close: () => void;
  onPick: (d: CardDeck, event: string, lock: boolean) => void;
}) {
  const [common, company] = useState("예술숲"),
    [event, festival] = useState(initial === "회사 소식" ? "" : initial),
    [pages, set] = useState(first),
    [at, go] = useState(0);
  const [style, design] = useState<Style>({
    layout: "split",
    light: false,
    center: false,
    serif: false,
  });
  const [ref, reference] = useState(""),
    [art, poster] = useState(""),
    [brief, write] = useState("");
  const [colors, palette] = useState(base),
    [refColors, setRefColors] = useState(base);
  const [loading, wait] = useState(true),
    [error, fail] = useState(""),
    [message, notify] = useState("");
  const [proposal, propose] = useState<Page[]>([]);
  const [group, filter] = useState("전체"),
    [query, search] = useState(""),
    [setIndex, setIndexTo] = useState(-1);
  const [eventMode, eventOnly] = useState(!!seed),
    [commonFont, setCommonFont] = useState(""),
    [eventFont, setEventFont] = useState("");
  const font = eventMode ? eventFont : commonFont,
    changeFont = eventMode ? setEventFont : setCommonFont;
  const [previous, remember] = useState<{
    pages: Page[];
    at: number;
    index: number;
  } | null>(null);
  const [accent, accentTo] = useState("#edac57");
  const [mark, markAs] = useState<Artwork>();
  const [visual, setVisual] = useState<ReturnType<typeof analyzeVisual>>();
  const [original, sourceImage] = useState<HTMLImageElement>();
  const [region, selectRegion] = useState<Setup["region"]>();
  const [moon, setMoon] = useState(false),
    [ticket, setTicket] = useState(false);
  const [part, choosePart] = useState(-2);
  const [signature, selectSignature] = useState(-1);
  const [basic, chooseBasic] = useState(-1),
    [shelf, chooseShelf] = useState("추천"),
    [demo, demoPhoto] = useState("");
  const standard = !eventMode && basic >= 0;
  const featured = !eventMode && signature >= 0;
  const [catalog, showCatalog] = useState(browse);
  const [copy, setCopy] = useState("");
  const [rollback, backup] = useState<Page[]>();
  const parts = useMemo(
    () => (original ? visualParts(original, region) : []),
    [original, region],
  );
  const [coverMode, setCoverMode] = useState<CoverMode>("auto");
  const [auto, automate] = useState(true);
  const autoDesign = eventMode && art && auto && visual;
  const preserve =
    autoDesign &&
    (coverMode === "poster" || (coverMode === "auto" && visual.poster));
  const brand = eventMode ? event : common;
  const name = eventMode ? festival : company;
  const eventTheme =
    eventMode && art
      ? {
          ink: style.light ? colors.ink : colors.paper,
          back: style.light ? colors.paper : colors.ink,
          accent,
        }
      : undefined;
  const theme = eventTheme || paints[sets[setIndex]?.[3]];
  useEffect(() => {
    Promise.all(
      [0, 1, 2, 3, 4, 6, 7, 9, 17, 18, 19, 20].map((i) =>
        ensureLocalFont(sharedFonts[i].family),
      ),
    )
      .then((r) => {
        if (r.includes(false)) fail("공통 글꼴 일부를 읽지 못했습니다.");
        if (seed?.art && seed.ink && seed.paper) {
          const next = analyzeVisual(seed.art, seed.ink, seed.paper);
          sourceImage(seed.art);
          selectRegion(seed.region);
          choosePart(seed.region ? 0 : -2);
          setVisual(next);
          poster(seed.art.src);
          palette(next);
          accentTo(next.accent);
          setEventFont(next.font);
          design((s) => ({ ...s, light: next.vivid, serif: !next.vivid }));
          set(eventPages(seed.brand, seed));
        }
        wait(false);
      })
      .catch(() => {
        fail("글꼴 오류");
        wait(false);
      });
  }, [seed]);
  const { deck, warning } = useMemo(() => {
    if (loading) return {};
    try {
      const row = sets[setIndex];
      if (standard) {
        const cards = pages.map((p, i) => {
          const card = basicCard(basic, p, brand, i, pages.length, font);
          if (!p.composition) return card;
          card.decorations = [];
          card.texts = card.texts.filter((t) =>
            ["제목", "본문", "행사명", "쪽수"].includes(t.role),
          );
          const body = card.texts.find((t) => t.role === "본문");
          if (body) body.text = p.body;
          return composePage(card, p.composition);
        });
        return {
          deck: {
            version: 1 as const,
            name: brand + " · " + basics[basic][0],
            cards,
          },
        };
      }
      if (featured) {
        const cards = pages.map((page, i) => {
          if (!page.composition)
            return signatureCard(
              signature,
              page,
              brand,
              i,
              pages.length,
              font,
              style.center,
            );
          const card = signatureCard(
            signature,
            { ...page, photo: undefined },
            brand,
            i,
            pages.length,
            font,
          );
          card.decorations = [];
          card.photo = page.photo;
          return composePage(card, page.composition);
        });
        return {
          deck: {
            version: 1 as const,
            name: brand + " · " + signatures[signature][0],
            cards,
          },
        };
      }
      const deck = build(
        pages,
        brand,
        style,
        eventMode && art ? colors : refColors,
        eventMode ? art : undefined,
        theme,
        font ||
          (!eventMode && row && !style.serif
            ? collectionFace(row[0], row[1])
            : undefined),
      );
      if (!eventMode && row?.[1] === "현장 기록") {
        const defaults = setPages(row);
        deck.cards.forEach((card, i) => {
          if (defaults[i] && pages[i].composition === defaults[i].composition) {
            card.composition = undefined;
            if (moon && !font)
              for (const t of card.texts)
                if (t.role === "제목") t.fontFamily = "터담 송명";
            editorial(card, "journal", card.accent, i, moon ? [] : undefined);
          }
        });
      }
      if (autoDesign)
        applyVisual(
          deck,
          autoDesign,
          coverMode,
          accent,
          art,
          style.layout,
          style.center,
          pages.map((p) => !!p.composition),
          part === -2 ? null : parts[part],
          ticket,
        );
      if (eventMode && mark)
        for (const card of deck.cards)
          card.decorations = [{ ...mark }, ...(card.decorations || [])];
      return { deck };
    } catch (e) {
      return { warning: (e as Error).message };
    }
  }, [
    pages,
    brand,
    style,
    art,
    colors,
    refColors,
    loading,
    setIndex,
    accent,
    font,
    eventMode,
    mark,
    visual,
    auto,
    coverMode,
    parts,
    part,
    moon,
    ticket,
    signature,
    featured,
    basic,
    standard,
  ]);
  function edit(p: Partial<Page>) {
    set((prev) => prev.map((v, i) => (i === at ? { ...v, ...p } : v)));
  }
  async function read(file: File, kind: string) {
    wait(true);
    fail("");
    notify("");
    try {
      if (kind === "mark") {
        if (
          file.size > 20 * 1024 * 1024 ||
          !/^image\/(png|jpeg|webp)$/.test(file.type)
        )
          throw Error("20MB 이하의 PNG, JPG, WebP를 선택하세요.");
        const url = URL.createObjectURL(file);
        try {
          const im = await imageFrom(url),
            scale = Math.min(180 / im.width, 78 / im.height);
          const width = Math.max(1, Math.round(im.width * scale)),
            height = Math.max(1, Math.round(im.height * scale));
          const c = document.createElement("canvas");
          c.width = width * 3;
          c.height = height * 3;
          c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
          markAs({
            src: c.toDataURL(),
            name: "공통 장식",
            width,
            height,
            x: 1012 - width,
            y: 1320 - height,
            locked: true,
          });
        } finally {
          URL.revokeObjectURL(url);
        }
        return;
      }
      const src = await readPhoto(file);
      if (kind === "photo") {
        edit({ photo: src });
        return;
      }
      const { ink, paper, image } = await prepare(src);
      if (kind === "poster") {
        const next = analyzeVisual(image, ink, paper);
        if (
          (
            await Promise.all(
              [next.font, next.body].map((f) => ensureLocalFont(f)),
            )
          ).includes(false)
        )
          throw Error("추천 서체를 불러오지 못했어요.");
        sourceImage(image);
        selectRegion(undefined);
        choosePart(-2);
        setVisual(next);
        setCoverMode("auto");
        automate(true);
        setEventFont(next.font);
        accentTo(next.accent);
        design((s) => ({ ...s, light: next.vivid, serif: !next.vivid }));
        if (pages === first) set(eventPages(event, seed));
        poster(src);
        eventOnly(true);
        palette({ ink: next.ink, paper: next.paper });
      } else {
        reference(src);
        setRefColors({ ink, paper });
        propose([]);
        notify("참고 색을 적용했어요. 키비주얼이 있으면 행사 색을 우선합니다.");
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function placeCopy(rows: Page[]) {
    if (
      !rows.length ||
      rows.length > 20 ||
      rows.some(
        (r) =>
          !r.heading.trim() || r.heading.length > 90 || r.body.length > 350,
      )
    ) {
      fail("한 번에 1~20장, 제목 90자, 본문 350자까지 넣을 수 있어요.");
      return;
    }
    backup(pages);
    set(
      rows.map((r, i) => ({
        ...pages[i],
        ...r,
        purpose: i === 0 ? "표지" : pages[i]?.purpose || "본문",
      })),
    );
    go(0);
    fail("");
    notify(rows.length + "장에 원고를 넣었어요.");
  }
  async function fillFiles(files: File[]) {
    const slots = pages
      .map((p, i) => i)
      .filter(
        (i) =>
          !(
            eventMode &&
            (pages[i].purpose ? pages[i].purpose === "표지" : i === 0)
          ) &&
          (pages[i].composition
            ? usesPhoto(pages[i].composition!)
            : standard
              ? imageSlot(basic, i, pages.length)
              : style.layout !== "type"),
      );
    if (files.length > slots.length) {
      fail(
        "사진 자리가 " +
          slots.length +
          "개예요. 사진형 구도를 추가하거나 파일 수를 줄여 주세요.",
      );
      return;
    }
    wait(true);
    fail("");
    try {
      const updated = pages.slice();
      for (const [i, file] of files.entries())
        updated[slots[i]] = {
          ...updated[slots[i]],
          photo: await readPhoto(file),
        };
      backup(pages);
      set(updated);
      go(slots[0]);
      notify(files.length + "장을 사진 틀 순서대로 넣었어요.");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function analyze(textOnly = false) {
    wait(true);
    fail("");
    notify("");
    propose([]);
    try {
      const r = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "series",
          image: textOnly ? undefined : ref,
          brief: (textOnly ? copy : brief).trim(),
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "참고 이미지 분석에 실패했어요.");
      const { layout, serif, light, center, slides } = data;
      if (!textOnly) design({ layout, serif, light, center });
      if ((textOnly ? copy : brief).trim() && slides.length) propose(slides);
      notify(
        textOnly
          ? "추천 원고를 확인하고 적용하세요."
          : "추천 구도를 적용했어요. 아래에서 조정할 수 있어요.",
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function upload(label: string, kind: string, src: string, clear: () => void) {
    return (
      <div className={s.seriesUpload}>
        <label>
          {src && <img alt="" src={src} />} {label}
          <input
            aria-label={label}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void read(f, kind);
              e.target.value = "";
            }}
          />
        </label>
        {src && (
          <button onClick={clear} aria-label={label + " 삭제"}>
            ×
          </button>
        )}
      </div>
    );
  }
  const disabled = busy || loading,
    valid =
      !!deck &&
      !!brand.trim() &&
      (!eventMode || !!art) &&
      pages.every((v) => v.heading.trim());
  if (catalog) {
    const display = basics
      .map((row, i) => ({ row, i }))
      .filter(
        ({ row, i }) =>
          (shelf === "추천" || shelf === category(i)) &&
          [row[0], row[5], row[6], category(i)]
            .join(" ")
            .includes(query.trim()),
      );
    const picks =
      shelf !== "테마"
        ? []
        : signatures
            .map((row, i) => ({ row, i }))
            .filter(
              ({ row }) =>
                (group === "전체" || row[1] === group) &&
                [row[0], row[1], row[6], row[7]]
                  .join(" ")
                  .includes(query.trim()),
            );
    const matches =
      shelf !== "기존 구성"
        ? []
        : sets
            .map((row, i) => ({ row, i }))
            .filter(
              ({ row }) =>
                (group === "전체" || row[0] === group) &&
                row.join(" ").includes(query.trim()),
            );
    return (
      <div className={s.catalog}>
        <div className={s.catalogHead}>
          <div>
            <h2>템플릿 둘러보기</h2>
            <small>
              사진 수와 글 분량에 맞춰 고르세요. 사진은 미리보기용입니다.
            </small>
          </div>
          <input
            type="search"
            aria-label="템플릿 검색"
            placeholder="제목, 인터뷰, 안내…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            disabled={disabled}
            className={s.primary}
            onClick={() => {
              eventOnly(true);
              showCatalog(false);
            }}
          >
            행사 전용 만들기
          </button>
          <button onClick={close}>닫기</button>
        </div>
        <div className={s.filters}>
          {["추천", ...categories, "테마", "기존 구성"].map((n) => (
            <button
              key={n}
              aria-pressed={shelf === n}
              onClick={() => {
                chooseShelf(n);
                filter("전체");
                search("");
              }}
            >
              {n}
            </button>
          ))}
          {display.some((t) => category(t.i) !== "글 중심") && (
            <label style={{ marginLeft: "auto", cursor: "pointer" }}>
              내 사진으로 미리보기
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    try {
                      e.target.value = "";
                      fail("");
                      demoPhoto(await readPhoto(f));
                    } catch {
                      fail("사진을 읽지 못했어요.");
                    }
                }}
              />
            </label>
          )}
          {demo && <button onClick={() => demoPhoto("")}>사진 지우기</button>}
        </div>
        {(shelf === "테마" || shelf === "기존 구성") && (
          <div className={s.filters}>
            {setGroups.map((n) => (
              <button
                key={n}
                aria-pressed={group === n}
                onClick={() => filter(n)}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        {error && <small role="alert">{error}</small>}
        <div className={s.shelf} key={shelf}>
          {!loading &&
            display.map(({ row, i }) => {
              const example = basicPages(i),
                photo = imageSlot(i, 0, 5) ? demo || landscape(i) : undefined;
              return (
                <button
                  key={"basic" + i}
                  disabled={disabled}
                  aria-label={row[0] + " 기본형 열기"}
                  onClick={() => {
                    selectSignature(-1);
                    chooseBasic(i);
                    setIndexTo(-1);
                    eventOnly(false);
                    setCommonFont("");
                    set(
                      example.map((p, k) => ({
                        ...p,
                        photo: !k && photo && demo ? demo : undefined,
                      })),
                    );
                    go(0);
                    design({
                      layout: "split",
                      center: false,
                      serif: false,
                      light: false,
                    });
                    backup(undefined);
                    notify("");
                    fail("");
                    showCatalog(false);
                  }}
                >
                  <Tile
                    card={basicCard(i, { ...example[0], photo }, common, 0, 5)}
                    index={0}
                    total={5}
                    fail={fail}
                  />
                  <b>{row[0]}</b>
                  <small>{category(i)}</small>
                </button>
              );
            })}
          {!loading && picks.length > 0 && (
            <b style={{ gridColumn: "1 / -1" }}>
              그래픽 시리즈 · {picks.length}종
            </b>
          )}
          {!loading &&
            picks.map(({ row, i }) => {
              const example = samples(i);
              return (
                <button
                  key={"series" + i}
                  disabled={disabled}
                  aria-label={row[0] + " 시리즈 열기"}
                  onClick={() => {
                    chooseBasic(-1);
                    selectSignature(i);
                    setIndexTo(-1);
                    eventOnly(false);
                    setCommonFont("");
                    set(example);
                    go(0);
                    design({
                      layout: "split",
                      center: false,
                      serif: false,
                      light: false,
                    });
                    backup(undefined);
                    notify("");
                    fail("");
                    showCatalog(false);
                  }}
                >
                  <Tile
                    card={signatureCard(
                      i,
                      example[0],
                      common,
                      0,
                      example.length,
                    )}
                    index={0}
                    total={example.length}
                    fail={fail}
                  />
                  <b>{row[0]}</b>
                  <small>{row[1]} · 5장</small>
                </button>
              );
            })}
          {!loading && matches.length > 0 && (
            <b style={{ gridColumn: "1 / -1" }}>
              기본 구성 · {matches.length}종
            </b>
          )}
          {!loading &&
            matches.map(({ row, i }) => {
              const example = setPages(row);
              const c = build(
                example,
                common,
                style,
                refColors,
                undefined,
                paints[row[3]],
                commonFont || collectionFace(row[0], row[1]),
              ).cards[0];
              if (row[1] === "현장 기록") {
                c.composition = undefined;
                editorial(c, "journal", c.accent);
              }
              return (
                <button
                  key={i}
                  disabled={disabled}
                  aria-label={row[1] + " 템플릿 사용"}
                  onClick={() => {
                    if (!previous) remember({ pages, at, index: setIndex });
                    chooseBasic(-1);
                    selectSignature(-1);
                    setIndexTo(i);
                    set(example);
                    go(0);
                    eventOnly(false);
                    showCatalog(false);
                  }}
                >
                  <Tile card={c} index={0} total={example.length} fail={fail} />
                  <b>{row[1]}</b>
                  <small>
                    {row[0]} · {example.length}장
                  </small>
                </button>
              );
            })}
          {!matches.length && !picks.length && !display.length && (
            <p>조건에 맞는 템플릿이 없습니다.</p>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className={s.picker + " " + s.series}>
      <fieldset disabled={disabled}>
        <div className={s.row}>
          <h2>
            {eventMode
              ? "행사 전용"
              : standard
                ? basics[basic][0]
                : featured
                  ? signatures[signature][0]
                  : sets[setIndex]?.[1] || "시리즈 만들기"}
          </h2>
          <button onClick={() => showCatalog(true)}>템플릿 보기</button>
        </div>
        <div className={s.row}>
          <button aria-pressed={!eventMode} onClick={() => eventOnly(false)}>
            공통 템플릿
          </button>
          <button
            aria-pressed={eventMode}
            onClick={() => {
              if (!eventMode && !event) setEventFont(commonFont);
              eventOnly(true);
            }}
          >
            행사 전용
          </button>
        </div>
        <details className={s.sets}>
          <summary>원고·사진 한 번에 넣기</summary>
          <small>
            빈 줄로 카드를 나누세요. 첫 줄은 제목, 다음 줄부터는 본문입니다.
          </small>
          <textarea
            aria-label="일괄 원고"
            value={copy}
            maxLength={9000}
            onChange={(e) => {
              setCopy(e.target.value);
              propose([]);
            }}
          />
          <button
            disabled={!copy.trim()}
            onClick={() =>
              placeCopy(
                copy
                  .trim()
                  .split(/\n[ \t]*\n+/)
                  .map((block) => {
                    const [heading, ...lines] = block.trim().split("\n");
                    return { heading, body: lines.join("\n") };
                  }),
              )
            }
          >
            원고 나눠 넣기
          </button>
          <button
            disabled={!copy.trim() || copy.length > 2800}
            onClick={() => analyze(true)}
          >
            AI로 원고 재구성
          </button>
          <small>
            AI 재구성은 원고만 OpenAI에 보내며 비용이 발생해요. 최대
            2,800자입니다.
          </small>
          <label>
            여러 사진 선택
            <input
              aria-label="여러 사진 선택"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (files.length) void fillFiles(files);
              }}
            />
          </label>
          {rollback && (
            <button
              onClick={() => {
                set(rollback);
                backup(undefined);
                go(0);
                notify("");
                fail("");
              }}
            >
              일괄 적용 취소
            </button>
          )}
        </details>
        <details className={s.sets}>
          <summary>
            구성 세트 {sets.length}종 · {sets[setIndex]?.[1] || "고르기"}
          </summary>
          <input
            type="search"
            aria-label="구성 검색"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="채용, 마켓, 교육, 전시…"
          />
          <div className={s.row}>
            {setGroups.map((n) => (
              <button
                key={n}
                aria-pressed={group === n}
                onClick={() => filter(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <small>
            선택하면 새 원고와 순서로 미리 봅니다. 행사 색과 글꼴은 유지돼요.
          </small>
          {sets.map(
            (row, i) =>
              (group === "전체" || row[0] === group) &&
              row.join(" ").includes(query.trim()) && (
                <button
                  key={i}
                  aria-label={row[1] + " 구성"}
                  aria-pressed={setIndex === i}
                  onClick={() => {
                    if (!previous) remember({ pages, at, index: setIndex });
                    chooseBasic(-1);
                    selectSignature(-1);
                    setIndexTo(i);
                    set(setPages(row));
                    go(0);
                  }}
                >
                  <b>{row[1]}</b> · {1 + row[4].split("|").length}장
                  <small>{row[4].replaceAll("|", " · ")}</small>
                </button>
              ),
          )}
        </details>
        {previous && (
          <button
            onClick={() => {
              chooseBasic(-1);
              selectSignature(-1);
              set(previous.pages);
              go(previous.at);
              setIndexTo(previous.index);
              remember(null);
            }}
          >
            세트 선택 전으로
          </button>
        )}
        <label>
          행사·브랜드
          <input
            list="cardEvents"
            maxLength={60}
            value={brand}
            onChange={(e) => {
              const value = e.target.value;
              if (autoDesign)
                set((rows) =>
                  rows.map((row) =>
                    row.purpose === "표지" &&
                    row.heading === (brand.trim() || "행사명")
                      ? { ...row, heading: value.trim() || "행사명" }
                      : row,
                  ),
                );
              name(value);
            }}
          />
        </label>
        <div className={s.row}>
          {featured || standard ? (
            <small>
              글과 사진을 교체하거나 아래에서 한 장씩 구도를 바꿀 수 있어요.
            </small>
          ) : (
            (["split", "full", "type"] as const).map((l, i) => (
              <button
                key={l}
                aria-pressed={l === style.layout}
                onClick={() => design({ ...style, layout: l })}
              >
                {["매거진", "전면 사진", "글 중심"][i]}
              </button>
            ))
          )}
        </div>
        {!eventMode && sets[setIndex]?.[1] === "현장 기록" && (
          <button aria-pressed={moon} onClick={() => setMoon(!moon)}>
            달빛 화보
          </button>
        )}
        {autoDesign && (
          <button
            aria-pressed={
              ticket && part === -2 && style.layout === "split" && !style.center
            }
            onClick={() => {
              const enable = !(
                ticket &&
                part === -2 &&
                style.layout === "split" &&
                !style.center
              );
              if (enable) {
                choosePart(-2);
                design({ ...style, layout: "split", center: false });
              }
              setTicket(enable);
            }}
          >
            공연 티켓
          </button>
        )}
        {eventMode && upload("표지 키비주얼", "poster", art, () => poster(""))}
        {eventMode && art && visual && (
          <>
            <label>
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => automate(e.target.checked)}
              />{" "}
              키비주얼 자동 디자인
            </label>
            {auto && (
              <label>
                표지 방식
                <select
                  aria-label="표지 방식"
                  value={coverMode}
                  onChange={(e) => setCoverMode(e.target.value as CoverMode)}
                >
                  <option value="auto">
                    자동 ·{" "}
                    {visual.poster ? "포스터 전체 유지" : "여백에 제목 배치"}
                  </option>
                  <option value="poster">포스터 전체 유지</option>
                  <option value="title">여백에 제목 배치</option>
                </select>
              </label>
            )}
          </>
        )}
        {autoDesign && original && (
          <div className={s.crop}>
            <details>
              <summary>원화 장식 선택 · 선택 사항</summary>
              <div className={s.row}>
                {parts.map((v, i) => (
                  <button
                    key={i}
                    aria-label={v.name + " " + (i + 1)}
                    aria-pressed={part === i}
                    onClick={() => choosePart(i)}
                  >
                    <img
                      src={v.src}
                      alt=""
                      style={{
                        width: 52,
                        height: 48,
                        objectFit: "contain",
                        background: "#d5d6d7",
                      }}
                    />
                  </button>
                ))}
              </div>
              {!parts.length && (
                <small>
                  분리할 그림을 찾지 못했어요. 원화에서 직접 선택할 수 있어요.
                </small>
              )}
              <div className={s.row}>
                <button
                  aria-pressed={part === -1 || (!parts.length && part === 0)}
                  onClick={() => choosePart(-1)}
                >
                  기본 장식
                </button>
                <button
                  aria-pressed={part === -2 && !ticket}
                  onClick={() => {
                    choosePart(-2);
                    setTicket(false);
                  }}
                >
                  장식 없이
                </button>
              </div>
              <details>
                <summary>원화에서 직접 선택</summary>
                <Picker
                  single
                  art={{ image: original, ...colors }}
                  regions={region ? [region] : []}
                  change={(list) => {
                    selectRegion(list[0]);
                    choosePart(0);
                  }}
                />
                <small>
                  드래그한 범위에서 다시 분리해요. 마지막 후보는 선택한 사각형
                  전체입니다.
                </small>
              </details>
            </details>
          </div>
        )}
        {eventMode &&
          upload("공통 장식", "mark", mark?.src || "", () => markAs(undefined))}
        {eventMode && (
          <>
            <small>
              행사 이름과 키비주얼을 넣고 원본을 고정하세요. 다음 게시물은
              행사·템플릿에서 사본을 만들 수 있어요.
            </small>
            <div className={s.row}>
              <label>
                진한 색
                <input
                  type="color"
                  value={colors.ink}
                  onChange={(e) => palette({ ...colors, ink: e.target.value })}
                />
              </label>
              <label>
                밝은 색
                <input
                  type="color"
                  value={colors.paper}
                  onChange={(e) =>
                    palette({ ...colors, paper: e.target.value })
                  }
                />
              </label>
              <label>
                강조색
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => accentTo(e.target.value)}
                />
              </label>
            </div>
          </>
        )}
        <label>
          세트 제목 서체
          <select
            aria-label="세트 제목 서체"
            value={font}
            onChange={async (e) => {
              const next = e.target.value;
              wait(true);
              fail("");
              try {
                if (!next || (await ensureLocalFont(next))) changeFont(next);
                else fail("서체를 불러오지 못했어요.");
              } finally {
                wait(false);
              }
            }}
          >
            <option value="">기본 서체</option>
            {sharedFonts.map((f) => (
              <option key={f.family} value={f.family}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        {upload("디자인 레퍼런스", "reference", ref, () => {
          reference("");
          setRefColors(base);
          propose([]);
          notify("");
        })}
        {ref && (
          <>
            <label>
              시리즈 원고 (선택)
              <textarea
                value={brief}
                maxLength={2800}
                placeholder="비워 두면 디자인만 분석합니다."
                onChange={(e) => {
                  write(e.target.value);
                  propose([]);
                }}
              />
            </label>
            <button onClick={() => analyze()}>AI로 레퍼런스 분석</button>
            <small>
              참고 이미지와 원고를 OpenAI로 보냅니다. API 비용이 발생해요.
            </small>
          </>
        )}
        {message && <small>{message}</small>}
        {proposal.length > 0 && (
          <details open>
            <summary>추천 원고 {proposal.length}장</summary>
            {proposal.map((v, i) => (
              <p key={i}>
                <b>{v.heading}</b> {v.body}
              </p>
            ))}
            <button
              onClick={() => {
                placeCopy(proposal);
                go(0);
                propose([]);
              }}
            >
              현재 원고를 추천 원고로 교체
            </button>
          </details>
        )}
        <div className={s.row}>
          {!featured &&
            !standard &&
            (["light", "serif", "center"] as const).map((k, i) => (
              <button
                key={k}
                aria-pressed={style[k]}
                onClick={() => {
                  if (k === "serif") changeFont("");
                  design({ ...style, [k]: !style[k] });
                }}
              >
                {["밝은 배경", "명조", "가운데"][i]}
              </button>
            ))}
        </div>
        <h3>{at + 1}장 편집</h3>
        {deck && !(autoDesign && deck.cards[at].purpose === "표지") && (
          <PresetGallery
            card={deck.cards[at]}
            choose={(composition) => edit({ composition })}
          />
        )}
        <label>
          페이지 유형
          <select
            aria-label="페이지 유형"
            value={
              pages[at].purpose ||
              (!at ? "표지" : at === pages.length - 1 ? "마무리" : "본문")
            }
            onChange={(e) =>
              edit({
                purpose: e.target.value,
                composition: purposes[e.target.value],
              })
            }
          >
            {Object.keys(purposes).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {!(autoDesign && deck?.cards[at]?.purpose === "표지") && (
          <label>
            이 장의 구도
            <select
              aria-label="이 장의 구도"
              value={pages[at].composition || ""}
              onChange={(e) => edit({ composition: e.target.value })}
            >
              <option value="">시리즈 기본값</option>
              {compositions.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        {preserve && deck?.cards[at]?.purpose === "표지" && (
          <small>
            표지 문구는 원본에 포함돼요. 추가 문구를 표시하려면 ‘여백에 제목
            배치’를 선택하세요.
          </small>
        )}
        <label>
          카드 제목
          <textarea
            aria-label="카드 제목"
            maxLength={90}
            value={pages[at].heading}
            onChange={(e) => edit({ heading: e.target.value })}
          />
        </label>
        <label>
          본문
          <textarea
            aria-label="본문"
            maxLength={350}
            value={pages[at].body}
            onChange={(e) => edit({ body: e.target.value })}
          />
        </label>
        {(style.layout !== "type" || pages[at].composition) &&
          (!eventMode ||
            !art ||
            (pages[at].purpose ? pages[at].purpose !== "표지" : at !== 0)) &&
          upload("이 장의 사진", "photo", pages[at].photo || "", () =>
            edit({ photo: undefined }),
          )}
        <div className={s.row}>
          <button
            disabled={pages.length >= 20}
            onClick={() => {
              set([...pages, { heading: "새 제목", body: "" }]);
              go(pages.length);
            }}
          >
            + 한 장
          </button>
          <button
            disabled={pages.length === 1}
            onClick={() => {
              set(pages.filter((_, i) => i !== at));
              go(Math.max(0, at - 1));
            }}
          >
            이 장 삭제
          </button>
        </div>
      </fieldset>
      <div className={s.gallery}>
        {deck?.cards.map((card, i) => (
          <button
            key={i}
            aria-pressed={at === i}
            disabled={disabled}
            aria-label={`시리즈 ${i + 1}장`}
            draggable
            onDragStart={(e) =>
              e.dataTransfer.setData("application/x-series", String(i))
            }
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const src = e.dataTransfer.getData("application/x-series");
              if (!src || +src === i) return;
              const a = pages.map((p, j) => ({
                ...p,
                purpose: deck.cards[j].purpose,
              }));
              if (!a[+src]) return;
              a.splice(i, 0, a.splice(+src, 1)[0]);
              set(a);
              go(i);
            }}
            onClick={() => go(i)}
          >
            <Tile card={card} index={i} total={pages.length} fail={fail} />
            {i + 1} · {card.purpose} · {pages[i].heading.slice(0, 16)}
          </button>
        ))}
        {loading && <p>이미지와 글꼴을 준비하고 있어요…</p>}
      </div>
      <div className={s.pickBar}>
        <span role="status">
          {warning ||
            error ||
            (!valid && !loading
              ? eventMode && !art
                ? "행사 전용 키비주얼을 선택하세요."
                : "행사명과 각 장 제목을 채워 주세요."
              : pages.length + "장 · 카드를 선택해 문구와 사진을 바꾸세요.")}
        </span>
        <button disabled={disabled} onClick={close}>
          닫기
        </button>
        <button
          disabled={!valid || disabled}
          onClick={() => deck && onPick(deck, brand.trim(), false)}
        >
          자유 편집
        </button>
        <button
          className={s.primary}
          disabled={!valid || disabled}
          onClick={() => deck && onPick(deck, brand.trim(), true)}
        >
          원본 고정하고 시작
        </button>
      </div>
    </div>
  );
}
