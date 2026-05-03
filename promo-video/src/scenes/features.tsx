import {makeScene2D, Rect, Txt, Circle, Icon} from '@motion-canvas/2d';
import {
  createRef,
  createRefArray,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeInCubic,
  easeInOutCubic,
} from '@motion-canvas/core';

const FEATURES = [
  {
    emoji: '🤖',
    title: 'IA Avancée',
    desc: 'Powered by GPT — analyse intelligente',
    color: '#6366f1',
  },
  {
    emoji: '💰',
    title: 'Finance Islamique',
    desc: 'Conseils halal & conformes Charia',
    color: '#10b981',
  },
  {
    emoji: '📊',
    title: 'Analyse de Marché',
    desc: 'Données en temps réel & prévisions',
    color: '#f59e0b',
  },
  {
    emoji: '🔒',
    title: 'Sécurité Totale',
    desc: 'Vos données protégées & privées',
    color: '#3b82f6',
  },
];

export default makeScene2D(function* (view) {
  view.fill('#0a0a1a');
  const title = createRef<Txt>();
  const cards = createRefArray<Rect>();
  const cardTexts = createRefArray<Txt>();
  const cardDescs = createRefArray<Txt>();
  const cardEmojis = createRefArray<Txt>();
  const cardAccents = createRefArray<Rect>();

  const positions = [
    {x: -300, y: -80},
    {x: 100, y: -80},
    {x: -300, y: 120},
    {x: 100, y: 120},
  ];

  view.add(
    <>
      <Txt
        ref={title}
        text={'Pourquoi DinarGPT ?'}
        fontSize={52}
        fontWeight={800}
        fill={'#ffffff'}
        fontFamily={'Arial, sans-serif'}
        y={-280}
        opacity={0}
      />

      {FEATURES.map((f, i) => (
        <Rect
          ref={cards}
          width={360}
          height={160}
          radius={20}
          fill={'rgba(20,20,50,0.9)'}
          stroke={f.color + '55'}
          lineWidth={1.5}
          x={positions[i].x}
          y={positions[i].y}
          opacity={0}
          scale={0.85}
          shadowColor={f.color + '44'}
          shadowBlur={30}
        >
          {/* Left accent bar */}
          <Rect
            ref={cardAccents}
            width={5}
            height={100}
            radius={3}
            fill={f.color}
            x={-165}
          />

          {/* Emoji */}
          <Txt
            ref={cardEmojis}
            text={f.emoji}
            fontSize={38}
            x={-120}
            y={-15}
          />

          {/* Feature title */}
          <Txt
            ref={cardTexts}
            text={f.title}
            fontSize={22}
            fontWeight={700}
            fill={'#ffffff'}
            fontFamily={'Arial, sans-serif'}
            x={40}
            y={-22}
          />

          {/* Feature description */}
          <Txt
            ref={cardDescs}
            text={f.desc}
            fontSize={15}
            fontWeight={400}
            fill={'rgba(180,185,220,0.85)'}
            fontFamily={'Arial, sans-serif'}
            x={40}
            y={16}
          />
        </Rect>
      ))}
    </>,
  );

  // ── Animation ──

  // Title
  yield* all(
    title().opacity(1, 0.7, easeOutCubic),
    title().y(-260, 0.7, easeOutCubic),
  );

  yield* waitFor(0.3);

  // Cards fan in with stagger
  yield* sequence(
    0.12,
    ...cards.map((card) =>
      all(
        card.opacity(1, 0.5, easeOutCubic),
        card.scale(1, 0.5, easeOutCubic),
      ),
    ),
  );

  yield* waitFor(1.8);

  // Highlight each card briefly
  yield* sequence(
    0.15,
    ...cards.map((card, i) =>
      all(
        card.scale(1.04, 0.18, easeInOutCubic),
        card.scale(1, 0.18, easeInOutCubic),
      ),
    ),
  );

  yield* waitFor(0.8);

  // Fade out
  yield* all(
    title().opacity(0, 0.5, easeInCubic),
    ...cards.map((card) => card.opacity(0, 0.5, easeInCubic)),
  );
});
