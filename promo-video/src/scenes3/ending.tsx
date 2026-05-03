import {makeScene2D, Rect, Txt, Circle} from '@motion-canvas/2d';
import {
  createRef,
  createRefArray,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeOutBack,
  easeInCubic,
  easeInOutCubic,
} from '@motion-canvas/core';

const GREEN = '#00c896';
const RED = '#ff3b30';
const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#888888';

const AIS = [
  {name: 'ChatGPT',  dot: '#10a37f', emoji: '🤖', x: -500, y: -280},
  {name: 'Claude',   dot: '#d97757', emoji: '🔶', x:  500, y: -280},
  {name: 'Gemini',   dot: '#4285f4', emoji: '✨', x: -500, y:  280},
  {name: 'DeepSeek', dot: '#7c6af7', emoji: '🔮', x:  500, y:  280},
];

const CONFETTI_COLORS = [GREEN, RED, '#f59e0b', '#3b82f6', '#ec4899', WHITE, '#a78bfa'];

export default makeScene2D(function* (view) {
  view.fill(BG);

  // AI emoji bubbles in corners
  const aiBubbles = createRefArray<Rect>();
  const aiEmojis = createRefArray<Txt>();
  const aiReactions = createRefArray<Txt>();

  // Confetti
  const confetti = createRefArray<Circle>();
  const confettiData = Array.from({length: 30}, (_, i) => ({
    angle: (i / 30) * Math.PI * 2,
    dist: 180 + (i % 5) * 60,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 7 + (i % 4) * 3,
  }));

  // Center explosion ring
  const ring1 = createRef<Circle>();
  const ring2 = createRef<Circle>();

  // Logo
  const logoWrap = createRef<Rect>();
  const tagline = createRef<Txt>();
  const subTag = createRef<Txt>();

  // CTA
  const ctaBtn = createRef<Rect>();
  const ctaUrl = createRef<Txt>();

  // Flexy teaser
  const flexy = createRef<Rect>();

  const REACTIONS = ['🎉 Enfin !', '🙌 Incroyable !', '🔥 C\'est ouf !', '🇩🇿 Vive l\'Algérie !'];

  view.add(
    <>
      {/* AI bubbles in corners */}
      {AIS.map((ai, i) => (
        <Rect
          ref={aiBubbles}
          width={170}
          height={90}
          radius={18}
          fill={ai.dot + '18'}
          stroke={ai.dot + '55'}
          lineWidth={1.5}
          x={ai.x}
          y={ai.y}
          opacity={0}
          scale={0.5}
        >
          <Txt ref={aiEmojis} text={ai.emoji} fontSize={30} x={-50} />
          <Txt
            ref={aiReactions}
            text={REACTIONS[i]}
            fontSize={14}
            fontWeight={700}
            fill={WHITE}
            fontFamily={'Arial, sans-serif'}
            x={20}
          />
        </Rect>
      ))}

      {/* Burst rings */}
      <Circle ref={ring1} width={20} height={20} fill={'rgba(0,0,0,0)'} stroke={GREEN} lineWidth={4} opacity={0} />
      <Circle ref={ring2} width={20} height={20} fill={'rgba(0,0,0,0)'} stroke={'#f59e0b'} lineWidth={3} opacity={0} />

      {/* Confetti */}
      {confettiData.map((c, i) => (
        <Circle
          ref={confetti}
          width={c.size}
          height={c.size}
          fill={c.color}
          x={0}
          y={0}
          opacity={0}
        />
      ))}

      {/* Center: Logo */}
      <Rect ref={logoWrap} opacity={0} scale={0.6} y={-90} layout gap={0} alignItems={'center'}>
        <Txt text={'Dinar'} fontSize={80} fontWeight={900} fill={WHITE} fontFamily={'Arial, sans-serif'} />
        <Txt text={'GPT'} fontSize={80} fontWeight={900} fill={GREEN} fontFamily={'Arial, sans-serif'} />
      </Rect>

      <Txt
        ref={tagline}
        text={"L'IA mondiale, enfin en Algérie 🇩🇿"}
        fontSize={26}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        y={-10}
        opacity={0}
      />

      <Txt
        ref={subTag}
        text={'Sans Visa · Payez en Dinars · 4 modèles IA'}
        fontSize={17}
        fill={GRAY}
        fontFamily={'Arial, sans-serif'}
        y={35}
        opacity={0}
      />

      {/* CTA */}
      <Rect
        ref={ctaBtn}
        width={420}
        height={64}
        radius={32}
        fill={RED}
        y={115}
        opacity={0}
        scale={0.85}
        shadowColor={RED + '66'}
        shadowBlur={40}
      >
        <Txt
          text={'🔥  Réserver ma place — GRATUIT'}
          fontSize={19}
          fontWeight={700}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      <Txt
        ref={ctaUrl}
        text={'dinargpt.com'}
        fontSize={22}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        letterSpacing={2}
        y={205}
        opacity={0}
      />

      {/* Flexy teaser */}
      <Rect
        ref={flexy}
        width={420}
        height={54}
        radius={14}
        fill={'rgba(124,106,247,0.1)'}
        stroke={'#7c6af7'}
        lineWidth={1}
        y={280}
        opacity={0}
        scale={0.9}
        layout
        alignItems={'center'}
        gap={12}
        padding={[0, 20]}
      >
        <Txt text={'📱'} fontSize={22} />
        <Txt text={'Bientôt : Formule Flexy — rechargez à la carte'} fontSize={14} fontWeight={600} fill={'#a78bfa'} fontFamily={'Arial, sans-serif'} />
      </Rect>
    </>,
  );

  // 1. AI bubbles pop in from corners
  yield* sequence(
    0.1,
    ...aiBubbles.map((b) =>
      all(b.opacity(1, 0.4, easeOutBack), b.scale(1, 0.4, easeOutBack)),
    ),
  );

  yield* waitFor(0.3);

  // 2. Burst rings explode
  yield* all(
    ring1().opacity(1, 0.1),
    ring1().width(500, 0.6, easeOutCubic),
    ring1().height(500, 0.6, easeOutCubic),
    ring1().opacity(0, 0.6),
    ring2().opacity(1, 0.1),
    ring2().width(700, 0.8, easeOutCubic),
    ring2().height(700, 0.8, easeOutCubic),
    ring2().opacity(0, 0.8),
  );

  // 3. Confetti explodes
  yield* all(
    ...confettiData.map((c, i) =>
      all(
        confetti[i].opacity(1, 0.1),
        confetti[i].x(Math.cos(c.angle) * c.dist, 0.7, easeOutCubic),
        confetti[i].y(Math.sin(c.angle) * c.dist, 0.7, easeOutCubic),
        confetti[i].opacity(0, 0.45).wait(0.35),
      ),
    ),
  );

  // 4. Logo bursts in
  yield* all(
    logoWrap().opacity(1, 0.5, easeOutBack),
    logoWrap().scale(1, 0.5, easeOutBack),
    logoWrap().y(-80, 0.5, easeOutCubic),
  );

  yield* sequence(
    0.1,
    all(tagline().opacity(1, 0.4), tagline().y(-20, 0.4, easeOutCubic)),
    all(subTag().opacity(1, 0.4), subTag().y(25, 0.4, easeOutCubic)),
  );

  yield* waitFor(0.2);

  // 5. CTA
  yield* all(ctaBtn().opacity(1, 0.5, easeOutBack), ctaBtn().scale(1, 0.5, easeOutBack));
  yield* all(ctaUrl().opacity(1, 0.4), ctaUrl().y(195, 0.4, easeOutCubic));

  yield* waitFor(0.3);

  // 6. Flexy teaser
  yield* all(
    flexy().opacity(1, 0.4, easeOutBack),
    flexy().scale(1, 0.4, easeOutBack),
    flexy().y(270, 0.4, easeOutCubic),
  );

  // 7. Button pulses
  yield* waitFor(0.5);
  for (let i = 0; i < 3; i++) {
    yield* all(ctaBtn().scale(1.05, 0.18, easeInOutCubic), ctaBtn().shadowBlur(60, 0.18));
    yield* all(ctaBtn().scale(1, 0.18, easeInOutCubic), ctaBtn().shadowBlur(40, 0.18));
    yield* waitFor(0.4);
  }

  yield* waitFor(1.5);
});
