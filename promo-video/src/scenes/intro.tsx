import {makeScene2D, Circle, Txt, Rect, Line} from '@motion-canvas/2d';
import {
  createRef,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeInOutCubic,
  easeInCubic,
  Vector2,
  createSignal,
} from '@motion-canvas/core';

export default makeScene2D(function* (view) {
  view.fill('#0a0a1a');
  // ── Background gradient effect ──
  const bgGlow = createRef<Circle>();
  const logo = createRef<Rect>();
  const logoText = createRef<Txt>();
  const tagline = createRef<Txt>();
  const subtag = createRef<Txt>();
  const glowRing = createRef<Circle>();

  view.add(
    <>
      {/* Ambient glow */}
      <Circle
        ref={bgGlow}
        width={900}
        height={900}
        fill={'rgba(99,102,241,0.08)'}
        opacity={0}
      />

      {/* Outer ring */}
      <Circle
        ref={glowRing}
        width={320}
        height={320}
        lineWidth={2}
        stroke={'rgba(99,102,241,0.4)'}
        fill={'rgba(0,0,0,0)'}
        opacity={0}
        scale={0.3}
      />

      {/* Logo card */}
      <Rect
        ref={logo}
        width={280}
        height={280}
        radius={48}
        fill={'rgba(16,16,40,0.95)'}
        stroke={'rgba(99,102,241,0.6)'}
        lineWidth={2}
        opacity={0}
        scale={0.5}
        shadowColor={'rgba(99,102,241,0.5)'}
        shadowBlur={60}
      >
        <Txt
          text={'D'}
          fontSize={140}
          fontWeight={800}
          fill={'#fff'}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* DinarGPT */}
      <Txt
        ref={logoText}
        text={'DinarGPT'}
        fontSize={80}
        fontWeight={800}
        fill={'#ffffff'}
        fontFamily={'Arial, sans-serif'}
        y={200}
        opacity={0}
      />

      {/* Tagline */}
      <Txt
        ref={tagline}
        text={"L'IA au service de votre patrimoine"}
        fontSize={30}
        fontWeight={400}
        fill={'rgba(199,210,254,0.9)'}
        fontFamily={'Arial, sans-serif'}
        y={270}
        opacity={0}
      />

      {/* Sub-tagline */}
      <Txt
        ref={subtag}
        text={'dinargpt.com'}
        fontSize={22}
        fontWeight={600}
        fill={'rgba(99,102,241,0.9)'}
        fontFamily={'Arial, sans-serif'}
        y={320}
        opacity={0}
      />
    </>,
  );

  // ── Animation sequence ──

  // 1. Background glow fades in
  yield* bgGlow().opacity(1, 1.2, easeOutCubic);

  // 2. Ring expands in
  yield* all(
    glowRing().opacity(1, 0.6),
    glowRing().scale(1, 0.9, easeOutCubic),
  );

  // 3. Logo card pops in
  yield* all(
    logo().opacity(1, 0.5, easeOutCubic),
    logo().scale(1, 0.7, easeOutCubic),
  );

  yield* waitFor(0.3);

  // 4. Text slides up
  yield* sequence(
    0.15,
    all(
      logoText().opacity(1, 0.6),
      logoText().y(190, 0.6, easeOutCubic),
    ),
    all(
      tagline().opacity(1, 0.5),
      tagline().y(260, 0.5, easeOutCubic),
    ),
    all(
      subtag().opacity(1, 0.5),
      subtag().y(310, 0.5, easeOutCubic),
    ),
  );

  // 5. Pulse ring animation
  yield* all(
    glowRing().scale(1.15, 0.8, easeInOutCubic),
    glowRing().opacity(0.3, 0.8),
  );
  yield* all(
    glowRing().scale(1, 0.6, easeOutCubic),
    glowRing().opacity(1, 0.6),
  );

  yield* waitFor(1.0);

  // 6. Fade out
  yield* all(
    bgGlow().opacity(0, 0.6, easeInCubic),
    glowRing().opacity(0, 0.5),
    logo().opacity(0, 0.5),
    logoText().opacity(0, 0.5),
    tagline().opacity(0, 0.5),
    subtag().opacity(0, 0.5),
  );
});
