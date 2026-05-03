import {makeScene2D, Rect, Txt, Circle, Line} from '@motion-canvas/2d';
import {
  createRef,
  createRefArray,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeInCubic,
  easeOutBack,
  easeInOutCubic,
} from '@motion-canvas/core';

const GREEN = '#00c896';
const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#888888';
const RED = '#ff3b30';

export default makeScene2D(function* (view) {
  view.fill(BG);

  const glow1 = createRef<Circle>();
  const glow2 = createRef<Circle>();

  const logo = createRef<Rect>();
  const tagline = createRef<Txt>();
  const counter = createRef<Rect>();
  const counterTxt = createRef<Txt>();
  const counterSub = createRef<Txt>();

  const btn = createRef<Rect>();
  const btnTxt = createRef<Txt>();
  const url = createRef<Txt>();

  // "Bientôt" flexy teaser
  const teaserCard = createRef<Rect>();
  const teaserIcon = createRef<Txt>();
  const teaserTxt = createRef<Txt>();
  const teaserSub = createRef<Txt>();

  const statsRow = createRefArray<Rect>();
  const STATS = [
    {num: '247', label: 'abonnements actifs'},
    {num: '4', label: 'modèles IA'},
    {num: '100%', label: 'paiement local'},
  ];

  view.add(
    <>
      {/* Background glows */}
      <Circle ref={glow1} width={600} height={600} fill={'rgba(0,200,150,0.06)'} x={-150} y={100} opacity={0} />
      <Circle ref={glow2} width={400} height={400} fill={'rgba(255,59,48,0.04)'} x={200} y={-100} opacity={0} />

      {/* Logo */}
      <Rect ref={logo} y={-260} opacity={0} layout gap={0} alignItems={'center'}>
        <Txt text={'Dinar'} fontSize={64} fontWeight={900} fill={WHITE} fontFamily={'Arial, sans-serif'} />
        <Txt text={'GPT'} fontSize={64} fontWeight={900} fill={GREEN} fontFamily={'Arial, sans-serif'} />
      </Rect>

      {/* Tagline */}
      <Txt
        ref={tagline}
        text={"L'IA mondiale, enfin en Algérie."}
        fontSize={26}
        fontWeight={400}
        fill={GRAY}
        fontFamily={'Arial, sans-serif'}
        y={-195}
        opacity={0}
      />

      {/* Stats row */}
      {STATS.map((s, i) => (
        <Rect
          ref={statsRow}
          width={180}
          height={80}
          radius={14}
          fill={'#141414'}
          stroke={'#1e1e1e'}
          lineWidth={1}
          x={(i - 1) * 200}
          y={-110}
          opacity={0}
          scale={0.85}
          layout
          direction={'column'}
          alignItems={'center'}
          justifyContent={'center'}
          gap={4}
        >
          <Txt text={s.num} fontSize={28} fontWeight={900} fill={GREEN} fontFamily={'Arial, sans-serif'} />
          <Txt text={s.label} fontSize={11} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
      ))}

      {/* Lancement counter */}
      <Rect
        ref={counter}
        width={460}
        height={80}
        radius={16}
        fill={'#141414'}
        stroke={'#2a2a2a'}
        lineWidth={1}
        y={10}
        opacity={0}
      >
        <Txt ref={counterTxt} text={'⏳  Lancement dans'} fontSize={18} fontWeight={600} fill={WHITE} fontFamily={'Arial, sans-serif'} x={-60} />
        <Txt text={'14 jours'} fontSize={18} fontWeight={900} fill={GREEN} fontFamily={'Arial, sans-serif'} x={120} />
        <Rect width={80} height={26} radius={13} fill={RED} x={230}>
          <Txt text={'-20% 🔥'} fontSize={12} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
        </Rect>
      </Rect>

      {/* CTA Button */}
      <Rect
        ref={btn}
        width={440}
        height={66}
        radius={33}
        fill={RED}
        y={110}
        opacity={0}
        scale={0.85}
        shadowColor={RED + '66'}
        shadowBlur={40}
      >
        <Txt
          ref={btnTxt}
          text={'🔥  Réserver ma place — GRATUIT'}
          fontSize={19}
          fontWeight={700}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* URL */}
      <Txt
        ref={url}
        text={'dinargpt.com'}
        fontSize={22}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        letterSpacing={2}
        y={200}
        opacity={0}
      />

      {/* Flexy teaser */}
      <Rect
        ref={teaserCard}
        width={460}
        height={80}
        radius={16}
        fill={'rgba(124,106,247,0.1)'}
        stroke={'#7c6af7'}
        lineWidth={1.5}
        y={290}
        opacity={0}
        scale={0.9}
      >
        <Txt ref={teaserIcon} text={'📱'} fontSize={28} x={-190} />
        <Rect layout direction={'column'} gap={4} x={20}>
          <Txt ref={teaserTxt} text={'Bientôt : Formule Flexy'} fontSize={17} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          <Txt ref={teaserSub} text={'Rechargez à la carte, sans abonnement'} fontSize={13} fill={'#a78bfa'} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Rect width={80} height={26} radius={13} fill={'#7c6af7'} x={185}>
          <Txt text={'BIENTÔT'} fontSize={10} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} letterSpacing={1} />
        </Rect>
      </Rect>
    </>,
  );

  // Glows
  yield* all(glow1().opacity(1, 1.0), glow2().opacity(1, 1.0));

  // Logo
  yield* all(logo().opacity(1, 0.6, easeOutCubic), logo().y(-250, 0.6, easeOutCubic));
  yield* all(tagline().opacity(1, 0.5), tagline().y(-185, 0.5, easeOutCubic));

  yield* waitFor(0.2);

  // Stats pop in
  yield* sequence(
    0.1,
    ...statsRow.map(s => all(s.opacity(1, 0.4, easeOutBack), s.scale(1, 0.4, easeOutBack))),
  );

  yield* waitFor(0.3);

  // Counter
  yield* all(counter().opacity(1, 0.5, easeOutCubic));

  yield* waitFor(0.3);

  // CTA button
  yield* all(btn().opacity(1, 0.5, easeOutBack), btn().scale(1, 0.5, easeOutBack));
  yield* all(url().opacity(1, 0.4), url().y(195, 0.4, easeOutCubic));

  yield* waitFor(0.4);

  // Flexy teaser slides up
  yield* all(
    teaserCard().opacity(1, 0.5, easeOutBack),
    teaserCard().scale(1, 0.5, easeOutBack),
    teaserCard().y(280, 0.5, easeOutCubic),
  );

  yield* waitFor(0.5);

  // Button pulses x2
  for (let i = 0; i < 2; i++) {
    yield* all(btn().scale(1.05, 0.2, easeInOutCubic), btn().shadowBlur(60, 0.2));
    yield* all(btn().scale(1, 0.2, easeInOutCubic), btn().shadowBlur(40, 0.2));
    yield* waitFor(0.35);
  }

  yield* waitFor(2.0);
});
