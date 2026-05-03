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
const BLUE = '#1a4fa0';

export default makeScene2D(function* (view) {
  view.fill(BG);

  const headline = createRef<Txt>();
  const sub = createRef<Txt>();

  // Big DZD display
  const dzdCircle = createRef<Circle>();
  const dzdText = createRef<Txt>();
  const dzdLabel = createRef<Txt>();

  // No Visa cross
  const visaBox = createRef<Rect>();
  const visaCross = createRef<Txt>();
  const visaLabel = createRef<Txt>();

  // Payment methods
  const edaCard = createRef<Rect>();
  const cibCard = createRef<Rect>();

  // Benefits list
  const benefits = createRefArray<Rect>();
  const BENEFITS = [
    {icon: '✅', text: 'Edahabia acceptée (Algérie Poste · CCP)'},
    {icon: '✅', text: 'Carte CIB acceptée (toutes banques)'},
    {icon: '✅', text: 'Paiement sécurisé via Chargily Pay'},
    {icon: '✅', text: 'Facture officielle DZD automatique'},
  ];

  // Divider
  const divider = createRef<Rect>();

  view.add(
    <>
      {/* Tag */}
      <Txt
        ref={headline}
        text={'PAIEMENT 100% LOCAL'}
        fontSize={14}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        letterSpacing={3}
        y={-330}
        opacity={0}
      />

      {/* Main title */}
      <Txt
        ref={sub}
        text={'Sans Visa. Payez en Dinars.'}
        fontSize={52}
        fontWeight={900}
        fill={WHITE}
        fontFamily={'Arial, sans-serif'}
        y={-270}
        opacity={0}
      />

      {/* Big DZD circle */}
      <Circle
        ref={dzdCircle}
        width={180}
        height={180}
        fill={'rgba(0,200,150,0.08)'}
        stroke={GREEN}
        lineWidth={2}
        x={-360}
        y={20}
        opacity={0}
        scale={0.5}
      >
        <Txt
          ref={dzdText}
          text={'DZD'}
          fontSize={40}
          fontWeight={900}
          fill={GREEN}
          fontFamily={'Arial, sans-serif'}
          y={-8}
        />
        <Txt
          ref={dzdLabel}
          text={'Dinar'}
          fontSize={14}
          fill={GRAY}
          fontFamily={'Arial, sans-serif'}
          y={28}
        />
      </Circle>

      {/* NO VISA box */}
      <Rect
        ref={visaBox}
        width={180}
        height={180}
        radius={90}
        fill={'rgba(255,59,48,0.08)'}
        stroke={RED}
        lineWidth={2}
        x={360}
        y={20}
        opacity={0}
        scale={0.5}
      >
        <Txt
          ref={visaCross}
          text={'🚫'}
          fontSize={52}
          y={-14}
        />
        <Txt
          ref={visaLabel}
          text={'Pas de Visa'}
          fontSize={15}
          fontWeight={700}
          fill={RED}
          fontFamily={'Arial, sans-serif'}
          y={36}
        />
      </Rect>

      {/* Divider */}
      <Rect ref={divider} width={2} height={0} fill={'#2a2a2a'} x={0} y={20} radius={2} />

      {/* Edahabia card */}
      <Rect
        ref={edaCard}
        width={300}
        height={60}
        radius={14}
        fill={'rgba(26,79,160,0.15)'}
        stroke={BLUE}
        lineWidth={1.5}
        y={-80}
        opacity={0}
        x={0}
        scale={0.85}
        layout
        alignItems={'center'}
        gap={12}
        padding={[0, 16]}
      >
        <Rect width={40} height={28} radius={4} fill={BLUE}>
          <Txt text={'E'} fontSize={18} fontWeight={900} fill={WHITE} fontFamily={'Arial'} />
        </Rect>
        <Rect layout direction={'column'} gap={2} grow={1}>
          <Txt text={'Edahabia'} fontSize={15} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          <Txt text={'Algérie Poste · CCP'} fontSize={11} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Circle width={22} height={22} fill={GREEN}>
          <Txt text={'✓'} fontSize={13} fontWeight={900} fill={'#000'} fontFamily={'Arial'} />
        </Circle>
      </Rect>

      {/* CIB card */}
      <Rect
        ref={cibCard}
        width={300}
        height={60}
        radius={14}
        fill={'rgba(255,59,48,0.1)'}
        stroke={RED + '88'}
        lineWidth={1.5}
        y={0}
        opacity={0}
        x={0}
        scale={0.85}
        layout
        alignItems={'center'}
        gap={12}
        padding={[0, 16]}
      >
        <Rect width={40} height={28} radius={4} fill={RED}>
          <Txt text={'CIB'} fontSize={10} fontWeight={900} fill={WHITE} fontFamily={'Arial'} />
        </Rect>
        <Rect layout direction={'column'} gap={2} grow={1}>
          <Txt text={'Carte CIB'} fontSize={15} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          <Txt text={'Toutes banques algériennes'} fontSize={11} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Circle width={22} height={22} fill={GREEN}>
          <Txt text={'✓'} fontSize={13} fontWeight={900} fill={'#000'} fontFamily={'Arial'} />
        </Circle>
      </Rect>

      {/* Benefits */}
      {BENEFITS.map((b, i) => (
        <Rect
          ref={benefits}
          width={560}
          height={44}
          radius={10}
          fill={'#111111'}
          stroke={'#1e1e1e'}
          lineWidth={1}
          y={90 + i * 52}
          opacity={0}
          scale={0.9}
          layout
          alignItems={'center'}
          gap={12}
          padding={[0, 18]}
        >
          <Txt text={b.icon} fontSize={18} />
          <Txt text={b.text} fontSize={14} fill={WHITE} fontFamily={'Arial, sans-serif'} />
        </Rect>
      ))}
    </>,
  );

  // Headline
  yield* all(
    headline().opacity(1, 0.5),
    headline().y(-320, 0.5, easeOutCubic),
  );
  yield* all(
    sub().opacity(1, 0.6, easeOutCubic),
    sub().y(-260, 0.6, easeOutCubic),
  );

  yield* waitFor(0.2);

  // DZD + NoVisa circles pop in
  yield* all(
    dzdCircle().opacity(1, 0.5, easeOutBack),
    dzdCircle().scale(1, 0.5, easeOutBack),
    visaBox().opacity(1, 0.5, easeOutBack),
    visaBox().scale(1, 0.5, easeOutBack),
  );

  yield* waitFor(0.4);

  // Divider grows
  yield* divider().height(160, 0.4, easeOutCubic);

  yield* waitFor(0.3);

  // Fade circles, show payment methods
  yield* all(
    dzdCircle().opacity(0, 0.3),
    visaBox().opacity(0, 0.3),
    divider().opacity(0, 0.3),
  );

  yield* sequence(
    0.15,
    all(edaCard().opacity(1, 0.4, easeOutBack), edaCard().scale(1, 0.4, easeOutBack), edaCard().y(-90, 0.4, easeOutCubic)),
    all(cibCard().opacity(1, 0.4, easeOutBack), cibCard().scale(1, 0.4, easeOutBack), cibCard().y(-10, 0.4, easeOutCubic)),
  );

  yield* waitFor(0.3);

  // Benefits list
  yield* sequence(
    0.1,
    ...benefits.map(b =>
      all(b.opacity(1, 0.35, easeOutCubic), b.scale(1, 0.35, easeOutBack)),
    ),
  );

  yield* waitFor(1.5);

  // Fade out
  yield* all(
    headline().opacity(0, 0.4),
    sub().opacity(0, 0.4),
    edaCard().opacity(0, 0.4),
    cibCard().opacity(0, 0.4),
    ...benefits.map(b => b.opacity(0, 0.4)),
  );
});
