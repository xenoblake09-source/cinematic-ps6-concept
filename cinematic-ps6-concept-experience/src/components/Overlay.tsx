import type { ReactNode } from "react";

/**
 * Typography for the eight chapters. Every block is animated by the single
 * master timeline (see experience/masterTimeline.ts): `.char` elements are
 * masked, staggered, and rewound exactly with the scroll.
 */
function Word({ word }: { word: string }) {
  return (
    <span className="word">
      {Array.from(word).map((ch, i) => (
        <span key={i} className="char">
          {ch}
        </span>
      ))}
    </span>
  );
}

/** A single locked line of type. Words never split; long lines may only wrap at spaces. */
function Line({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <span className="line-mask" aria-hidden="true">
      {words.map((word, i) => (
        <span key={`${word}-${i}`}>
          <Word word={word} />
          {i < words.length - 1 && <span className="char char--space">&nbsp;</span>}
        </span>
      ))}
    </span>
  );
}

function Headline({ lines, aria, variant = "" }: { lines: string[]; aria: string; variant?: string }) {
  return (
    <h2 className={`t-display ${variant}`} aria-label={aria}>
      {lines.map((l) => (
        <Line key={l} text={l} />
      ))}
    </h2>
  );
}

function Block({
  scene,
  pos,
  kicker,
  lines,
  aria,
  variant = "",
  sub,
  extra,
  children,
}: {
  scene: string;
  pos: string;
  kicker: string;
  lines: string[];
  aria: string;
  variant?: string;
  sub?: string;
  extra?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`sceneText ${pos}`} data-scene={scene}>
      <div className="stack">
        <p className="t-kicker" data-kicker>
          {kicker}
        </p>
        <span className="rule" data-rule aria-hidden="true" />
        <Headline lines={lines} aria={aria} variant={variant} />
        {sub && (
          <p className="t-sub" data-sub>
            {sub}
          </p>
        )}
        {extra && (
          <p className="t-micro" data-extra>
            {extra}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

const WORLDS = [
  { tag: "World A", name: "Fantasy", desc: "Cathedrals of light above an endless fog." },
  { tag: "World B", name: "Sci-Fi", desc: "A city that never stops reaching upward." },
  { tag: "World C", name: "Apocalyptic", desc: "What remains when everything falls silent." },
];

const CYCLES = ["I. Awe", "II. Wonder", "III. Tension", "IV. Stillness"];

export function Overlay() {
  return (
    <>
      <h1 className="sr-only">
        PlayStation 6 — Beyond the Limits. An unofficial next-generation console concept experience.
      </h1>

      {/* 01 — THE VOID */}
      <Block
        scene="void"
        pos="pos-c"
        kicker="Sixth generation — concept film"
        lines={["THE FUTURE", "IS WAITING."]}
        aria="The future is waiting."
        sub="A new vision of play begins."
      />

      {/* 02 — THE AWAKENING */}
      <Block
        scene="awakening"
        pos="pos-bl"
        kicker="02 — The Awakening"
        lines={["NOT JUST A CONSOLE.", "A NEW DIMENSION."]}
        aria="Not just a console. A new dimension."
        sub="A sculptural form, imagined for the next generation of play."
      />

      {/* 03 — THE FORM */}
      <Block
        scene="form"
        pos="pos-tl"
        kicker="03 — The Form"
        lines={["DESIGNED TO", "DEFY EXPECTATIONS."]}
        aria="Designed to defy expectations."
        sub="An asymmetric silhouette in pearl and obsidian. Nothing here is accidental."
        extra="Original concept design — exploded study"
      />

      {/* 04 — THE CONTROLLER */}
      <Block
        scene="controller"
        pos="pos-bl"
        kicker="04 — The Controller"
        lines={["EVERY MOVEMENT.", "EVERY MOMENT."]}
        aria="Every movement. Every moment."
        variant="t-display--mid"
        sub="An original controller concept, built from the touch outward."
        extra="Component study — separation / reconstruction"
      />

      {/* 05 — WORLDS WITHOUT LIMITS */}
      <Block
        scene="worlds"
        pos="pos-bl"
        kicker="05 — Worlds Without Limits"
        lines={["WORLDS BEYOND", "IMAGINATION."]}
        aria="Worlds beyond imagination."
        sub="Three imagined places, glimpsed through the light."
        extra="Fictional visual demonstrations — not actual game titles"
      >
        <div className="worldTag" aria-hidden="true">
          {WORLDS.map((w, i) => (
            <div key={w.name} className="worldTag__item" data-world={i}>
              <span className="t-micro">{w.tag}</span>
              <span className="worldTag__name">{w.name}</span>
              <span className="t-fine">{w.desc}</span>
            </div>
          ))}
        </div>
      </Block>

      {/* 06 — THE POWER OF IMMERSION */}
      <Block
        scene="immersion"
        pos="pos-bl"
        kicker="06 — The Power of Immersion"
        lines={["FEEL EVERY WORLD.", "LIVE EVERY MOMENT."]}
        aria="Feel every world. Live every moment."
        sub="Light, atmosphere and motion, composed as one continuous feeling."
        extra="Visual demonstration of imagined next-generation play"
      >
        <div className="worldTag worldTag--cycle" aria-hidden="true">
          {CYCLES.map((c, i) => (
            <div key={c} className="worldTag__item" data-cycle={i}>
              <span className="t-kicker">{c}</span>
              <span className="t-fine">Moment {String(i + 1).padStart(2, "0")} / 04</span>
            </div>
          ))}
        </div>
      </Block>

      {/* 07 — THE REVEAL BUILDUP */}
      <Block
        scene="reveal"
        pos="pos-c pos-c--low"
        kicker="07 — The Reveal"
        lines={["THIS IS ONLY", "THE BEGINNING."]}
        aria="This is only the beginning."
        variant="t-display--mid t-display--thin"
        sub="Everything falls away. The light returns."
      />

      {/* 08 — THE FINAL REVEAL */}
      <div className="sceneText pos-final" data-scene="final">
        <div className="finalTop">
          <p className="t-kicker" data-kicker>
            08 — Beyond the Limits
          </p>
          <h2 className="t-display t-display--hero" aria-label="Play has no limits.">
            <Line text="PLAY HAS" />
            <Line text="NO LIMITS." />
          </h2>
        </div>
        <div className="finalBottom" data-stage>
          <div className="identity">
            <p className="identity__name" data-sub>
              PlayStation 6
            </p>
            <p className="identity__title" data-sub>
              Beyond the Limits
            </p>
            <p className="t-sub" data-sub>
              An unofficial next-generation concept.
            </p>
          </div>
          <p className="t-fine final__disclaimer" data-sub>
            Fan-made, non-commercial concept. Not affiliated with, endorsed by or associated with Sony Interactive
            Entertainment. “PlayStation” is a trademark of its respective owner. All hardware designs, worlds and
            features shown are fictional and unconfirmed.
          </p>
          <p className="t-fine final__disclaimer show-sm" data-sub>
            Unofficial concept. Not affiliated with Sony. All designs and worlds are fictional.
          </p>
        </div>
      </div>
    </>
  );
}
