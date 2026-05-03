import {makeScene2D, Rect, Txt, Circle, Line} from '@motion-canvas/2d';
import {
  createRef,
  createRefArray,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeOutBack,
} from '@motion-canvas/core';

const GREEN  = '#00c896';
const RED    = '#ff3b30';
const BG     = '#0a0a0a';
const WHITE  = '#ffffff';
const GRAY   = '#888888';
const CARD   = '#111111';

const AI_MODELS = [
  {name: 'ChatGPT',  dot: '#10a37f', emoji: '🤖'},
  {name: 'Claude',   dot: '#d97757', emoji: '🔶'},
  {name: 'Gemini',   dot: '#4285f4', emoji: '✨'},
  {name: 'DeepSeek', dot: '#7c6af7', emoji: '🔮'},
];

export default makeScene2D(function* (view) {
  view.fill(BG);

  /* ── decorative background glows ── */
  const glow1 = createRef<Circle>();
  const glow2 = createRef<Circle>();
  const glow3 = createRef<Circle>();

  /* ── top badge ── */
  const launchBadge = createRef<Rect>();

  /* ── logo ── */
  const logoRow = createRef<Rect>();

  /* ── headline ── */
  const h1 = createRef<Txt>();
  const h2 = createRef<Txt>();
  const h3 = createRef<Txt>();

  /* ── divider ── */
  const divider = createRef<Rect>();

  /* ── AI model badges ── */
  const modelBadges = createRefArray<Rect>();

  /* ── "seul site" tag ── */
  const exclusiveTag = createRef<Rect>();

  /* ── payment row ── */
  const payRow = createRef<Rect>();

  /* ── bottom bar ── */
  const bottomBar = createRef<Rect>();
  const urlTxt    = createRef<Txt>();
  const offreTxt  = createRef<Txt>();

  view.add(
    <>
      {/* ── Background glows ── */}
      <Circle ref={glow1} width={700} height={700}
        fill={'rgba(0,200,150,0.07)'} x={-300} y={-200} opacity={0} />
      <Circle ref={glow2} width={500} height={500}
        fill={'rgba(255,59,48,0.05)'} x={350}  y={300}  opacity={0} />
      <Circle ref={glow3} width={300} height={300}
        fill={'rgba(99,102,241,0.06)'} x={350} y={-350} opacity={0} />

      {/* ── Launch badge ── */}
      <Rect
        ref={launchBadge}
        width={320} height={38} radius={19}
        fill={'rgba(255,59,48,0.15)'}
        stroke={RED} lineWidth={1}
        y={-440} opacity={0}
        layout alignItems={'center'} gap={8} padding={[0,16]}
      >
        <Circle width={8} height={8} fill={RED} />
        <Txt text={'🚀  LANCEMENT OFFICIEL EN ALGÉRIE'}
          fontSize={13} fontWeight={700} fill={RED}
          fontFamily={'Arial, sans-serif'} letterSpacing={1} />
      </Rect>

      {/* ── Logo ── */}
      <Rect ref={logoRow} y={-370} opacity={0}
        layout gap={0} alignItems={'center'}
      >
        <Txt text={'Dinar'} fontSize={72} fontWeight={900}
          fill={WHITE} fontFamily={'Arial, sans-serif'} />
        <Txt text={'GPT'} fontSize={72} fontWeight={900}
          fill={GREEN} fontFamily={'Arial, sans-serif'} />
      </Rect>

      {/* ── Headlines ── */}
      <Txt ref={h1}
        text={'Le 1er site algérien'}
        fontSize={50} fontWeight={900} fill={WHITE}
        fontFamily={'Arial, sans-serif'} y={-270} opacity={0}
      />
      <Txt ref={h2}
        text={'qui regroupe toutes les IA'}
        fontSize={50} fontWeight={900} fill={GREEN}
        fontFamily={'Arial, sans-serif'} y={-210} opacity={0}
      />
      <Txt ref={h3}
        text={'au même endroit 🇩🇿'}
        fontSize={38} fontWeight={400} fill={GRAY}
        fontFamily={'Arial, sans-serif'} y={-155} opacity={0}
      />

      {/* ── Divider ── */}
      <Rect ref={divider}
        width={0} height={2} radius={2}
        fill={GREEN + '55'} y={-110} opacity={0}
      />

      {/* ── AI model badges ── */}
      {AI_MODELS.map((m, i) => (
        <Rect
          ref={modelBadges}
          width={210} height={64} radius={16}
          fill={m.dot + '14'} stroke={m.dot + '55'} lineWidth={1.5}
          x={(i - 1.5) * 230} y={-35}
          opacity={0} scale={0.85}
          layout alignItems={'center'} gap={10} padding={[0, 16]}
        >
          <Circle width={10} height={10} fill={m.dot} />
          <Txt text={m.emoji} fontSize={22} />
          <Txt text={m.name} fontSize={17} fontWeight={700}
            fill={WHITE} fontFamily={'Arial, sans-serif'} />
        </Rect>
      ))}

      {/* ── "Seul site en Algérie" exclusive tag ── */}
      <Rect
        ref={exclusiveTag}
        width={560} height={56} radius={14}
        fill={'rgba(0,200,150,0.08)'}
        stroke={GREEN + '44'} lineWidth={1}
        y={60} opacity={0}
        layout alignItems={'center'} gap={12} padding={[0, 20]}
      >
        <Txt text={'⭐'} fontSize={22} />
        <Txt
          text={'Le seul accès légal & local à ChatGPT, Claude, Gemini et DeepSeek'}
          fontSize={14} fontWeight={600} fill={WHITE}
          fontFamily={'Arial, sans-serif'} textWrap width={460}
        />
      </Rect>

      {/* ── Payment row ── */}
      <Rect
        ref={payRow}
        width={560} height={80} radius={16}
        fill={CARD} stroke={'#1e1e1e'} lineWidth={1}
        y={165} opacity={0} scale={0.9}
        layout alignItems={'center'} gap={0} padding={[0, 24]}
      >
        {/* DZD pill */}
        <Rect width={130} height={48} radius={24}
          fill={'rgba(0,200,150,0.12)'} stroke={GREEN} lineWidth={1.5}
          layout alignItems={'center'} gap={6} padding={[0, 14]}
        >
          <Txt text={'💰'} fontSize={18} />
          <Txt text={'En DZD'} fontSize={16} fontWeight={800}
            fill={GREEN} fontFamily={'Arial, sans-serif'} />
        </Rect>

        {/* separator */}
        <Rect width={1} height={40} fill={'#2a2a2a'} marginLeft={16} marginRight={16} />

        {/* No Visa */}
        <Rect width={150} height={48} radius={24}
          fill={'rgba(255,59,48,0.1)'} stroke={RED + '88'} lineWidth={1.5}
          layout alignItems={'center'} gap={6} padding={[0, 14]}
        >
          <Txt text={'🚫'} fontSize={18} />
          <Txt text={'Sans Visa'} fontSize={15} fontWeight={700}
            fill={RED} fontFamily={'Arial, sans-serif'} />
        </Rect>

        {/* separator */}
        <Rect width={1} height={40} fill={'#2a2a2a'} marginLeft={16} marginRight={16} />

        {/* Edahabia */}
        <Rect layout direction={'column'} gap={2}>
          <Txt text={'Edahabia ✓'} fontSize={13} fontWeight={700}
            fill={WHITE} fontFamily={'Arial, sans-serif'} />
          <Txt text={'Carte CIB ✓'} fontSize={13} fontWeight={700}
            fill={WHITE} fontFamily={'Arial, sans-serif'} />
        </Rect>
      </Rect>

      {/* ── Promo tag ── */}
      <Rect
        width={260} height={36} radius={18}
        fill={'rgba(255,59,48,0.12)'} stroke={RED} lineWidth={1}
        y={255} opacity={0}
        ref={offreTxt as any}
        layout alignItems={'center'} gap={8} padding={[0, 16]}
      >
        <Txt text={'🔥  -20% · Offre de lancement · 100 places'} fontSize={13}
          fontWeight={600} fill={RED} fontFamily={'Arial, sans-serif'} />
      </Rect>

      {/* ── Bottom bar ── */}
      <Rect
        ref={bottomBar}
        width={1080} height={80} radius={0}
        fill={'rgba(0,200,150,0.08)'}
        stroke={GREEN + '33'} lineWidth={1}
        y={500} opacity={0}
        layout alignItems={'center'} justifyContent={'center'} gap={16}
      >
        <Circle width={8} height={8} fill={GREEN} />
        <Txt ref={urlTxt}
          text={'dinargpt.com'}
          fontSize={28} fontWeight={900} fill={GREEN}
          fontFamily={'Arial, sans-serif'} letterSpacing={3}
        />
        <Circle width={8} height={8} fill={GREEN} />
        <Txt text={'Disponible maintenant →'}
          fontSize={18} fontWeight={600} fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>
    </>,
  );

  /* ══════════════════════════════════
     Animation — tout apparaît proprement
     (exporte n'importe quelle frame après la fin)
     ══════════════════════════════════ */

  // Glows
  yield* all(
    glow1().opacity(1, 0.8),
    glow2().opacity(1, 0.8),
    glow3().opacity(1, 0.8),
  );

  // Badge + logo
  yield* sequence(0.1,
    all(launchBadge().opacity(1, 0.5, easeOutBack), launchBadge().y(-430, 0.5, easeOutCubic)),
    all(logoRow().opacity(1, 0.5, easeOutBack), logoRow().y(-360, 0.5, easeOutCubic)),
  );

  // Headlines
  yield* sequence(0.08,
    all(h1().opacity(1, 0.45), h1().y(-260, 0.45, easeOutCubic)),
    all(h2().opacity(1, 0.45), h2().y(-200, 0.45, easeOutCubic)),
    all(h3().opacity(1, 0.4),  h3().y(-145, 0.4,  easeOutCubic)),
  );

  // Divider
  yield* all(divider().opacity(1, 0.3), divider().width(600, 0.5, easeOutCubic));

  // Model badges
  yield* sequence(0.08,
    ...modelBadges.map(b => all(b.opacity(1, 0.35, easeOutBack), b.scale(1, 0.35, easeOutBack))),
  );

  // Exclusive tag
  yield* all(exclusiveTag().opacity(1, 0.4, easeOutBack), exclusiveTag().y(50, 0.4, easeOutCubic));

  // Payment row
  yield* all(payRow().opacity(1, 0.4, easeOutBack), payRow().scale(1, 0.4, easeOutBack));

  // Promo tag
  yield* (offreTxt() as unknown as Rect).opacity(1, 0.4, easeOutBack);

  // Bottom bar
  yield* all(bottomBar().opacity(1, 0.5, easeOutCubic), bottomBar().y(490, 0.5, easeOutCubic));

  // Hold still — export this frame as PNG
  yield* waitFor(5);
});
