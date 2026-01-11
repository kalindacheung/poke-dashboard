import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./styles.css";

type PokemonListResponse = { results: { name: string; url: string }[] };

type PokemonDetails = {
  id: number;
  name: string;
  height: number;
  weight: number;
  sprites: {
    front_default: string | null;
    other?: { "official-artwork"?: { front_default: string | null } };
  };
  types: { slot: number; type: { name: string } }[];
  abilities: { ability: { name: string } }[];
  stats: { base_stat: number; stat: { name: string } }[];
  moves: { move: { name: string } }[];
};

type CardData = {
  id: number;
  name: string;
  url: string;
  types: string[];
  image: string | null;
  sprite: string | null;
};

const API = "https://pokeapi.co/api/v2/pokemon?limit=50";

function titleCase(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
function prettyName(s: string) {
  return titleCase(s.replaceAll("-", " "));
}
function pad3(n: number) {
  return String(n).padStart(3, "0");
}
function getErrorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Unexpected error.";
}

type Theme = { bg: string; chip: string; accent: string; accentSoft: string };

const typeTheme: Record<string, Theme> = {
  grass: {
    bg: "linear-gradient(135deg,#2dd4bf,#22c55e)",
    chip: "rgba(255,255,255,.22)",
    accent: "#22c55e",
    accentSoft: "rgba(34,197,94,.14)",
  },
  poison: {
    bg: "linear-gradient(135deg,#a78bfa,#8b5cf6)",
    chip: "rgba(255,255,255,.22)",
    accent: "#8b5cf6",
    accentSoft: "rgba(139,92,246,.14)",
  },
  fire: {
    bg: "linear-gradient(135deg,#fb7185,#f97316)",
    chip: "rgba(255,255,255,.22)",
    accent: "#f97316",
    accentSoft: "rgba(249,115,22,.14)",
  },
  water: {
    bg: "linear-gradient(135deg,#60a5fa,#22d3ee)",
    chip: "rgba(255,255,255,.22)",
    accent: "#3b82f6",
    accentSoft: "rgba(59,130,246,.14)",
  },
  electric: {
    bg: "linear-gradient(135deg,#fde047,#f59e0b)",
    chip: "rgba(0,0,0,.12)",
    accent: "#f59e0b",
    accentSoft: "rgba(245,158,11,.16)",
  },
  bug: {
    bg: "linear-gradient(135deg,#bef264,#22c55e)",
    chip: "rgba(0,0,0,.10)",
    accent: "#22c55e",
    accentSoft: "rgba(34,197,94,.14)",
  },
  normal: {
    bg: "linear-gradient(135deg,#e5e7eb,#9ca3af)",
    chip: "rgba(0,0,0,.10)",
    accent: "#6b7280",
    accentSoft: "rgba(107,114,128,.14)",
  },
  flying: {
    bg: "linear-gradient(135deg,#a5b4fc,#60a5fa)",
    chip: "rgba(0,0,0,.10)",
    accent: "#6366f1",
    accentSoft: "rgba(99,102,241,.14)",
  },
  ground: {
    bg: "linear-gradient(135deg,#fbbf24,#a16207)",
    chip: "rgba(0,0,0,.12)",
    accent: "#a16207",
    accentSoft: "rgba(161,98,7,.14)",
  },
  fairy: {
    bg: "linear-gradient(135deg,#f9a8d4,#fb7185)",
    chip: "rgba(0,0,0,.10)",
    accent: "#fb7185",
    accentSoft: "rgba(251,113,133,.14)",
  },
  psychic: {
    bg: "linear-gradient(135deg,#f472b6,#a78bfa)",
    chip: "rgba(255,255,255,.22)",
    accent: "#f472b6",
    accentSoft: "rgba(244,114,182,.14)",
  },
  rock: {
    bg: "linear-gradient(135deg,#a3a3a3,#525252)",
    chip: "rgba(255,255,255,.18)",
    accent: "#525252",
    accentSoft: "rgba(82,82,82,.14)",
  },
  ghost: {
    bg: "linear-gradient(135deg,#c084fc,#4f46e5)",
    chip: "rgba(255,255,255,.22)",
    accent: "#4f46e5",
    accentSoft: "rgba(79,70,229,.14)",
  },
  dragon: {
    bg: "linear-gradient(135deg,#818cf8,#7c3aed)",
    chip: "rgba(255,255,255,.22)",
    accent: "#7c3aed",
    accentSoft: "rgba(124,58,237,.14)",
  },
  dark: {
    bg: "linear-gradient(135deg,#64748b,#0f172a)",
    chip: "rgba(255,255,255,.18)",
    accent: "#0f172a",
    accentSoft: "rgba(15,23,42,.12)",
  },
  steel: {
    bg: "linear-gradient(135deg,#cbd5e1,#64748b)",
    chip: "rgba(0,0,0,.10)",
    accent: "#64748b",
    accentSoft: "rgba(100,116,139,.14)",
  },
  ice: {
    bg: "linear-gradient(135deg,#67e8f9,#60a5fa)",
    chip: "rgba(0,0,0,.10)",
    accent: "#06b6d4",
    accentSoft: "rgba(6,182,212,.14)",
  },
  fighting: {
    bg: "linear-gradient(135deg,#f87171,#ef4444)",
    chip: "rgba(255,255,255,.22)",
    accent: "#ef4444",
    accentSoft: "rgba(239,68,68,.14)",
  },
};

function themeFor(types: string[]) {
  const t = types?.[0];
  return (
    typeTheme[t] ?? {
      bg: "linear-gradient(135deg,#94a3b8,#64748b)",
      chip: "rgba(0,0,0,.10)",
      accent: "#64748b",
      accentSoft: "rgba(100,116,139,.14)",
    }
  );
}

function statPct(base: number) {
  const cap = 160;
  return `${Math.min(100, (base / cap) * 100)}%`;
}

type CSSVars = React.CSSProperties & {
  "--accent"?: string;
  "--accentSoft"?: string;
};

export default function App() {
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTopRef = useRef<number>(0);

  const [items, setItems] = useState<CardData[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [popupOpen, setPopupOpen] = useState(false);
  const [selected, setSelected] = useState<CardData | null>(null);

  const [tab, setTab] = useState<"about" | "stats" | "moves">("about");
  const [details, setDetails] = useState<PokemonDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 180);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    document.body.style.overflow = popupOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [popupOpen]);

  const rememberScroll = useCallback(() => {
    if (listRef.current) scrollTopRef.current = listRef.current.scrollTop;
  }, []);

  const restoreScroll = useCallback(() => {
    if (listRef.current) listRef.current.scrollTop = scrollTopRef.current;
  }, []);

  const closePopup = useCallback(() => {
    setPopupOpen(false);
    setSelected(null);
    setDetails(null);
    setDetailsError(null);
    requestAnimationFrame(() => restoreScroll());
  }, [restoreScroll]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && popupOpen) closePopup();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [popupOpen, closePopup]);

  async function loadList() {
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error(`List request failed (${res.status})`);
      const json: PokemonListResponse = await res.json();

      const cards = await Promise.all(
        (json.results ?? []).map(async (p) => {
          const dRes = await fetch(p.url);
          if (!dRes.ok) throw new Error(`Details fetch failed (${dRes.status})`);
          const d: PokemonDetails = await dRes.json();

          const types = (d.types ?? []).map((t) => t.type.name);
          const artwork = d.sprites?.other?.["official-artwork"]?.front_default ?? null;

          return {
            id: d.id,
            name: p.name,
            url: p.url,
            types,
            image: artwork ?? d.sprites?.front_default ?? null,
            sprite: d.sprites?.front_default ?? null,
          } satisfies CardData;
        })
      );

      cards.sort((a, b) => a.id - b.id);
      setItems(cards);
    } catch (e: unknown) {
      setErrorMsg(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadList();
  }, []);

  const filtered = useMemo(() => {
    if (!debouncedQuery) return items;
    return items.filter((p) => p.name.toLowerCase().includes(debouncedQuery));
  }, [items, debouncedQuery]);

  async function loadDetails(p: CardData) {
    setDetails(null);
    setDetailsError(null);
    setDetailsLoading(true);

    try {
      const res = await fetch(p.url);
      if (!res.ok) throw new Error(`Details request failed (${res.status})`);
      const d: PokemonDetails = await res.json();
      setDetails(d);
    } catch (e: unknown) {
      setDetailsError(getErrorMessage(e));
    } finally {
      setDetailsLoading(false);
    }
  }

  function openPopup(p: CardData) {
    rememberScroll();
    setSelected(p);
    setPopupOpen(true);
    setTab("about");
    void loadDetails(p);
  }

  const countText = loading ? "Loading…" : `${filtered.length} / ${items.length}`;
  const selectedTheme = themeFor(selected?.types ?? []);

  const modalVars: CSSVars = {
    "--accent": selectedTheme.accent,
    "--accentSoft": selectedTheme.accentSoft,
  };

  return (
    <div className="page">
      <header className="hero">
        <div className="heroInner">
          <div className="heroArt" aria-hidden="true">
            <img className="heroImg" src="/src/assets/homeBanner.png" alt="" />
          </div>

          <div className="heroStars" aria-hidden="true">
            ★ ★ ★
          </div>

          <h1 className="heroTitle">What Pokemon are you looking for?</h1>
          <p className="heroSub">Welcome, Trainer! What Pokémon are you looking for today?</p>

          <div className="heroSearchRow">
            <div className="heroSearchPill">
              <span className="heroSearchIcon" aria-hidden>
                ⌕
              </span>
              <input
                className="heroSearchInput"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Pokemon Name"
                autoComplete="off"
              />
            </div>

            <div className="heroCountPill">{countText}</div>
          </div>
        </div>

        <div className="clouds" aria-hidden="true" />
      </header>

      <main className="content">
        <div className="shell">
          <section className="panel">
            <div className="panelHeader">
              <div>
                <div className="panelTitle">Pokémon List</div>
                <div className="panelSub">Tap on any Pokémon to see detailed info, including moves and evolutions.</div>
              </div>

              <button className="btn" onClick={loadList} disabled={loading} type="button">
                Refresh
              </button>
            </div>

            {loading && (
              <div className="state">
                <div className="spinner" />
                <div className="stateText">Fetching Pokémon…</div>
              </div>
            )}

            {!loading && errorMsg && (
              <div className="state error">
                <div className="stateText">
                  <strong>Couldn’t load data.</strong>
                  <div className="muted">{errorMsg}</div>
                </div>
                <button className="btn primary" onClick={loadList} type="button">
                  Retry
                </button>
              </div>
            )}

            {!loading && !errorMsg && (
              <div className="scrollArea" ref={listRef} onScroll={rememberScroll}>
                {filtered.length === 0 ? (
                  <div className="empty">No Pokémon match your search.</div>
                ) : (
                  <div className="grid">
                    {filtered.map((p) => {
                      const th = themeFor(p.types);
                      return (
                        <button
                          key={p.id}
                          className="card"
                          style={{ background: th.bg }}
                          onClick={() => openPopup(p)}
                          type="button"
                        >
                          <div className="cardTop">
                            <div className="cardText">
                              <div className="cardName">{titleCase(p.name)}</div>
                              <div className="cardId">#{pad3(p.id)}</div>
                            </div>

                            <div className="cardImg">
                              {p.image ? <img src={p.image} alt={p.name} /> : <div className="imgFallback">?</div>}
                            </div>
                          </div>

                          <div className="chips">
                            {p.types.slice(0, 2).map((t) => (
                              <span key={t} className="chip" style={{ background: th.chip }}>
                                {titleCase(t)}
                              </span>
                            ))}
                          </div>

                          <div className="hint">Tap for details →</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="footer">Designed by Kalinda Cheung</footer>

      <div className={`overlay ${popupOpen ? "open" : ""}`} onClick={closePopup} />

      <div className={`modal ${popupOpen ? "open" : ""}`} role="dialog" aria-modal="true" aria-hidden={!popupOpen}>
        <div className="modalCard" onClick={(e) => e.stopPropagation()} style={modalVars}>
          <div className="mHero" style={{ background: selectedTheme.bg }}>
            <button className="mClose" onClick={closePopup} type="button" aria-label="Close">
              ✕
            </button>

            {selected?.id ? <div className="mId">#{pad3(selected.id)}</div> : null}

            <div className="mTitle">
              <div className="mName">{selected ? titleCase(selected.name) : "Details"}</div>
              <div className="mTypes">
                {(selected?.types ?? []).slice(0, 2).map((t) => (
                  <span key={t} className="mType">
                    {titleCase(t)}
                  </span>
                ))}
              </div>
            </div>

            <div className="mSprite">
              {selected?.image ? (
                <img src={selected.image} alt={selected.name} />
              ) : selected?.sprite ? (
                <img src={selected.sprite} alt={selected.name} />
              ) : null}
            </div>
          </div>

          <div className="mBody">
            {detailsLoading && (
              <div className="stateLight">
                <div className="spinner dark" />
                <div className="stateText darkText">Loading details…</div>
              </div>
            )}

            {!detailsLoading && detailsError && (
              <div className="stateLight error">
                <div className="stateText darkText">
                  <strong>Failed to load details.</strong>
                  <div className="mutedDark">{detailsError}</div>
                </div>
                {selected && (
                  <button className="btn2 primary2" onClick={() => loadDetails(selected)} type="button">
                    Retry
                  </button>
                )}
              </div>
            )}

            {!detailsLoading && !detailsError && details && (
              <>
                <div className="tabsLine" role="tablist" aria-label="Pokemon details tabs">
                  <button
                    className={`tabLine ${tab === "about" ? "active" : ""}`}
                    onClick={() => setTab("about")}
                    type="button"
                    role="tab"
                    aria-selected={tab === "about"}
                  >
                    About
                  </button>

                  <button
                    className={`tabLine ${tab === "stats" ? "active" : ""}`}
                    onClick={() => setTab("stats")}
                    type="button"
                    role="tab"
                    aria-selected={tab === "stats"}
                  >
                    Base Stats
                  </button>

                  <button
                    className={`tabLine ${tab === "moves" ? "active" : ""}`}
                    onClick={() => setTab("moves")}
                    type="button"
                    role="tab"
                    aria-selected={tab === "moves"}
                  >
                    Moves
                  </button>
                </div>

                {tab === "about" && (
                  <>
                    <div className="hwRow">
                      <div className="hwCard">
                        <div className="hwValue">
                          {(details.weight / 10).toFixed(1)}
                          <span className="hwUnit">KG</span>
                        </div>
                        <div className="hwLabel">Weight</div>
                      </div>

                      <div className="hwDivider">
                        <img src="/src/assets/about.png" alt="" />
                      </div>

                      <div className="hwCard">
                        <div className="hwValue">
                          {(details.height / 10).toFixed(2)}
                          <span className="hwUnit">M</span>
                        </div>
                        <div className="hwLabel">Height</div>
                      </div>
                    </div>

                    <div className="aboutRows">
                      <div className="aboutRow">
                        <span className="aboutKey">Abilities</span>
                        <span className="aboutVal">
                          {details.abilities?.length
                            ? details.abilities.map((a) => prettyName(a.ability.name)).join(", ")
                            : "N/A"}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {tab === "stats" && (
                  <div className="stats">
                    {details.stats.map((s) => (
                      <div className="statRow" key={s.stat.name}>
                        <div className="statName">{prettyName(s.stat.name)}</div>
                        <div className="statBar">
                          <div className="statFill" style={{ width: statPct(s.base_stat) }} />
                        </div>
                        <div className="statNum">{s.base_stat}</div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "moves" && (
                  <>
                    <div className="moves">
                      {details.moves.slice(0, 10).map((m) => (
                        <span className="move" key={m.move.name}>
                          {prettyName(m.move.name)}
                        </span>
                      ))}
                    </div>
                    <div className="mutedDark" style={{ marginTop: 10 }}>
                      Showing first 10 moves.
                    </div>
                  </>
                )}
              </>
            )}

            {!detailsLoading && !detailsError && !details && (
              <div className="mutedDark">Select a Pokémon to view details.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}