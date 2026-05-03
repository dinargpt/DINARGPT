import {makeScene2D, Rect, Txt, Circle, Line} from '@motion-canvas/2d';
import {
  createRef,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeInCubic,
  easeInOutCubic,
  loop,
  cancel,
} from '@motion-canvas/core';

export default makeScene2D(function* (view) {
  view.fill('#0a0a1a');
  const bgGlow1 = createRef<Circle>();
  const bgGlow2 = createRef<Circle>();
  const badge = createRef<Rect>();
  const headline = createRef<Txt>();
  const subheadline = createRef<Txt>();
  const ctaButton = createRef<Rect>();
  const ctaText = createRef<Txt>();
  const urlText = createRef<Txt>();
  const line1 = createRef<Line>();
  const line2 = createRef<Line>();
  const launchTag = createRef<Rect>();
  const launchTxt = createRef<Txt>();

  view.add(
    <>
      {/* Background glows */}
      <Circle
        ref={bgGlow1}
        width={700}
        height={700}
        fill={'rgba(99,102,241,0.1)'}
        x={-200}
        y={100}
        opacity={0}
      />
      <Circle
        ref={bgGlow2}
        width={500}
        height={500}
        fill={'rgba(16,185,129,0.07)'}
        x={200}
        y={-100}
        opacity={0}
      />

      {/* Decorative lines */}
      <Line
        ref={line1}
        points={[[-500, -10], [500, -10]]}
        lineWidth={1}
        stroke={'rgba(99,102,241,0.2)'}
        opacity={0}
      />
      <Line
        ref={line2}
        points={[[-500, 10], [500, 10]]}
        lineWidth={1}
        stroke={'rgba(99,102,241,0.2)'}
        opacity={0}
      />

      {/* Launch badge */}
      <Rect
        ref={launchTag}
        width={200}
        height={38}
        radius={19}
        fill={'rgba(99,102,241,0.15)'}
        stroke={'rgba(99,102,241,0.5)'}
        lineWidth={1}
        y={-240}
        opacity={0}
      >
        <Txt
          ref={launchTxt}
          text={'✦  LANCEMENT OFFICIEL  ✦'}
          fontSize={13}
          fontWeight={600}
          fill={'rgba(165,180,252,0.9)'}
          fontFamily={'Arial, sans-serif'}
          letterSpacing={1}
        />
      </Rect>

      {/* Main headline */}
      <Txt
        ref={headline}
        text={'Rejoignez la révolution'}
        fontSize={64}
        fontWeight={900}
        fill={'#ffffff'}
        fontFamily={'Arial, sans-serif'}
        y={-140}
        opacity={0}
      />

      {/* Sub headline with gradient-like color */}
      <Txt
        ref={subheadline}
        text={'Finance & Intelligence Artificielle'}
        fontSize={36}
        fontWeight={400}
        fill={'rgba(165,180,252,0.9)'}
        fontFamily={'Arial, sans-serif'}
        y={-75}
        opacity={0}
      />

      {/* CTA Button */}
      <Rect
        ref={ctaButton}
        width={340}
        height={70}
        radius={35}
        fill={'#6366f1'}
        y={30}
        opacity={0}
        scale={0.8}
        shadowColor={'rgba(99,102,241,0.6)'}
        shadowBlur={40}
      >
        <Txt
          ref={ctaText}
          text={'Essayer Gratuitement →'}
          fontSize={22}
          fontWeight={700}
          fill={'#ffffff'}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* URL */}
      <Txt
        ref={urlText}
        text={'dinargpt.com'}
        fontSize={28}
        fontWeight={700}
        fill={'rgba(99,102,241,0.9)'}
        fontFamily={'Arial, sans-serif'}
        y={140}
        opacity={0}
        letterSpacing={2}
      />
    </>,
  );

  // ── Animation ──

  // Background glows
  yield* all(
    bgGlow1().opacity(1, 1.5),
    bgGlow2().opacity(1, 1.2),
  );

  // Decorative lines
  yield* all(
    line1().opacity(1, 0.5),
    line2().opacity(1, 0.5),
  );

  // Launch badge
  yield* all(
    launchTag().opacity(1, 0.6, easeOutCubic),
    launchTag().y(-230, 0.6, easeOutCubic),
  );

  yield* waitFor(0.2);

  // Headline
  yield* sequence(
    0.15,
    all(
      headline().opacity(1, 0.7, easeOutCubic),
      headline().y(-130, 0.7, easeOutCubic),
    ),
    all(
      subheadline().opacity(1, 0.6, easeOutCubic),
      subheadline().y(-65, 0.6, easeOutCubic),
    ),
  );

  yield* waitFor(0.3);

  // CTA Button
  yield* all(
    ctaButton().opacity(1, 0.5, easeOutCubic),
    ctaButton().scale(1, 0.5, easeOutCubic),
  );

  yield* waitFor(0.2);

  // URL
  yield* all(
    urlText().opacity(1, 0.5, easeOutCubic),
    urlText().y(130, 0.5, easeOutCubic),
  );

  yield* waitFor(0.5);

  // Button pulse animation (2 times)
  for (let i = 0; i < 2; i++) {
    yield* all(
      ctaButton().scale(1.06, 0.25, easeInOutCubic),
      ctaButton().shadowBlur(70, 0.25),
    );
    yield* all(
      ctaButton().scale(1, 0.25, easeInOutCubic),
      ctaButton().shadowBlur(40, 0.25),
    );
    yield* waitFor(0.4);
  }

  yield* waitFor(1.5);

  // Final fade out
  yield* all(
    bgGlow1().opacity(0, 0.8),
    bgGlow2().opacity(0, 0.8),
    line1().opacity(0, 0.5),
    line2().opacity(0, 0.5),
    launchTag().opacity(0, 0.5),
    headline().opacity(0, 0.6),
    subheadline().opacity(0, 0.5),
    ctaButton().opacity(0, 0.5),
    urlText().opacity(0, 0.5),
  );
});
