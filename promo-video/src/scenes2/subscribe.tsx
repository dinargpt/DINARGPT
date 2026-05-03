import {makeScene2D, Rect, Txt, Circle} from '@motion-canvas/2d';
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
  loop,
  cancel,
  Color,
} from '@motion-canvas/core';

const GREEN = '#00c896';
const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#888888';
const CARD = '#141414';
const RED = '#ff3b30';

export default makeScene2D(function* (view) {
  view.fill(BG);

  const label = createRef<Txt>();
  const goCard = createRef<Rect>();
  const plusCard = createRef<Rect>();
  const bizCard = createRef<Rect>();
  const cursor = createRef<Txt>();

  // Confetti refs
  const confetti = createRefArray<Circle>();

  // Burst elements
  const burstRing = createRef<Circle>();
  const successMsg = createRef<Rect>();
  const successTxt = createRef<Txt>();
  const successSub = createRef<Txt>();

  const CONFETTI_COLORS = [GREEN, RED, '#f59e0b', '#3b82f6', '#ec4899', WHITE];
  const confettiPositions = Array.from({length: 18}, (_, i) => ({
    angle: (i / 18) * Math.PI * 2,
    dist: 200 + Math.random() * 200,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 8 + Math.floor(Math.random() * 8),
  }));

  view.add(
    <>
      <Txt
        ref={label}
        text={'Choisissez votre plan ChatGPT'}
        fontSize={34}
        fontWeight={700}
        fill={WHITE}
        fontFamily={'Arial, sans-serif'}
        y={-310}
        opacity={0}
      />

      {/* GO */}
      <Rect
        ref={goCard}
        width={280}
        height={310}
        radius={16}
        fill={CARD}
        stroke={'#2a2a2a'}
        lineWidth={1}
        x={-320}
        y={20}
        opacity={0}
        scale={0.9}
      >
        <Txt text={'GO'} fontSize={18} fontWeight={700} fill={GRAY} fontFamily={'Arial, sans-serif'} y={-118} />
        <Txt text={'ChatGPT Go'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={-92} />
        <Rect layout gap={6} alignItems={'center'} y={-62}>
          <Txt text={'1 990'} fontSize={13} fill={GRAY} fontFamily={'Arial, sans-serif'} opacity={0.5} />
          <Rect padding={[3, 8]} radius={10} fill={RED}>
            <Txt text={'-10%'} fontSize={11} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          </Rect>
        </Rect>
        <Rect layout alignItems={'baseline'} gap={4} y={-18}>
          <Txt text={'1 790'} fontSize={48} fontWeight={900} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          <Txt text={'DZD'} fontSize={16} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Txt text={'/mois'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={32} />
        {['GPT-5 standard', '300 msgs/mois', 'Edahabia ou CIB'].map((f, i) => (
          <Txt text={'✓  ' + f} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={70 + i * 24} />
        ))}
        <Rect width={240} height={42} radius={21} fill={'rgba(0,0,0,0)'} stroke={'#2a2a2a'} lineWidth={1} y={155}>
          <Txt text={'Réserver →'} fontSize={13} fontWeight={600} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
      </Rect>

      {/* PLUS — highlighted */}
      <Rect
        ref={plusCard}
        width={300}
        height={360}
        radius={20}
        fill={CARD}
        stroke={GREEN}
        lineWidth={2}
        x={0}
        y={0}
        opacity={0}
        scale={0.9}
        shadowColor={GREEN + '44'}
        shadowBlur={50}
      >
        <Rect width={120} height={28} radius={14} fill={GREEN} y={-193}>
          <Txt text={'POPULAIRE'} fontSize={12} fontWeight={700} fill={'#000'} fontFamily={'Arial, sans-serif'} letterSpacing={1} />
        </Rect>
        <Txt text={'PLUS'} fontSize={18} fontWeight={700} fill={GRAY} fontFamily={'Arial, sans-serif'} y={-152} />
        <Txt text={'ChatGPT Plus'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={-126} />
        <Rect layout gap={6} alignItems={'center'} y={-96}>
          <Txt text={'2 490'} fontSize={13} fill={GRAY} fontFamily={'Arial, sans-serif'} opacity={0.5} />
          <Rect padding={[3, 8]} radius={10} fill={RED}>
            <Txt text={'-20%'} fontSize={11} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          </Rect>
        </Rect>
        <Rect layout alignItems={'baseline'} gap={4} y={-46}>
          <Txt text={'1 990'} fontSize={58} fontWeight={900} fill={GREEN} fontFamily={'Arial, sans-serif'} />
          <Txt text={'DZD'} fontSize={18} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Txt text={'/mois · offre lancement'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={18} />
        {['GPT-5 complet', '1 000 msgs/mois', 'Images DALL-E', 'Support WhatsApp'].map((f, i) => (
          <Txt text={'✓  ' + f} fontSize={12} fill={WHITE} fontFamily={'Arial, sans-serif'} y={55 + i * 24} />
        ))}
        <Rect width={260} height={48} radius={24} fill={GREEN} y={168} shadowColor={GREEN + '66'} shadowBlur={20}>
          <Txt text={'Réserver ma place →'} fontSize={14} fontWeight={700} fill={'#000'} fontFamily={'Arial, sans-serif'} />
        </Rect>
      </Rect>

      {/* BUSINESS */}
      <Rect
        ref={bizCard}
        width={280}
        height={310}
        radius={16}
        fill={CARD}
        stroke={'#2a2a2a'}
        lineWidth={1}
        x={320}
        y={20}
        opacity={0}
        scale={0.9}
      >
        <Txt text={'BUSINESS'} fontSize={18} fontWeight={700} fill={GRAY} fontFamily={'Arial, sans-serif'} y={-118} />
        <Txt text={'ChatGPT Business'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={-92} />
        <Rect layout gap={6} alignItems={'center'} y={-62}>
          <Txt text={'3 490'} fontSize={13} fill={GRAY} fontFamily={'Arial, sans-serif'} opacity={0.5} />
          <Rect padding={[3, 8]} radius={10} fill={RED}>
            <Txt text={'-10%'} fontSize={11} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          </Rect>
        </Rect>
        <Rect layout alignItems={'baseline'} gap={4} y={-18}>
          <Txt text={'3 140'} fontSize={48} fontWeight={900} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          <Txt text={'DZD'} fontSize={16} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Txt text={'/mois'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={32} />
        {['GPT-5 complet', '3 utilisateurs', '3 000 msgs/mois'].map((f, i) => (
          <Txt text={'✓  ' + f} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} y={70 + i * 24} />
        ))}
        <Rect width={240} height={42} radius={21} fill={'rgba(0,0,0,0)'} stroke={'#2a2a2a'} lineWidth={1} y={155}>
          <Txt text={'Réserver →'} fontSize={13} fontWeight={600} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
      </Rect>

      {/* Cursor */}
      <Txt ref={cursor} text={'👆'} fontSize={40} x={200} y={400} opacity={0} />

      {/* Confetti dots */}
      {confettiPositions.map((c, i) => (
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

      {/* Burst ring */}
      <Circle
        ref={burstRing}
        width={10}
        height={10}
        fill={'rgba(0,0,0,0)'}
        stroke={GREEN}
        lineWidth={3}
        opacity={0}
      />

      {/* Success overlay */}
      <Rect
        ref={successMsg}
        width={500}
        height={180}
        radius={24}
        fill={'#0d1f1a'}
        stroke={GREEN}
        lineWidth={2}
        y={20}
        opacity={0}
        scale={0.8}
        shadowColor={GREEN + '55'}
        shadowBlur={60}
      >
        <Txt ref={successTxt} text={'🎉 Abonnement activé !'} fontSize={32} fontWeight={900} fill={WHITE} fontFamily={'Arial, sans-serif'} y={-30} />
        <Txt ref={successSub} text={'Plan PLUS · 1 990 DZD/mois'} fontSize={18} fill={GREEN} fontFamily={'Arial, sans-serif'} y={22} />
      </Rect>
    </>,
  );

  // Label
  yield* all(label().opacity(1, 0.5), label().y(-300, 0.5, easeOutCubic));

  // Cards pop in
  yield* sequence(
    0.12,
    all(goCard().opacity(1, 0.4, easeOutBack), goCard().scale(1, 0.4, easeOutBack)),
    all(plusCard().opacity(1, 0.4, easeOutBack), plusCard().scale(1, 0.4, easeOutBack)),
    all(bizCard().opacity(1, 0.4, easeOutBack), bizCard().scale(1, 0.4, easeOutBack)),
  );

  yield* waitFor(0.6);

  // Cursor moves to PLUS button
  yield* all(cursor().opacity(1, 0.3), cursor().x(80, 0.3));
  yield* cursor().y(168, 0.5, easeInOutCubic);

  yield* waitFor(0.2);

  // Click!
  yield* all(
    cursor().scale(0.8, 0.1),
    plusCard().scale(0.97, 0.1),
  );
  yield* all(
    cursor().scale(1, 0.1),
    plusCard().scale(1, 0.1),
  );

  // Burst ring
  yield* all(
    burstRing().opacity(1, 0.1),
    burstRing().width(300, 0.5, easeOutCubic),
    burstRing().height(300, 0.5, easeOutCubic),
    burstRing().opacity(0, 0.5),
  );

  // Confetti explodes
  yield* all(
    cursor().opacity(0, 0.2),
    ...confettiPositions.map((c, i) =>
      all(
        confetti[i].opacity(1, 0.1),
        confetti[i].x(Math.cos(c.angle) * c.dist, 0.6, easeOutCubic),
        confetti[i].y(Math.sin(c.angle) * c.dist, 0.6, easeOutCubic),
        confetti[i].opacity(0, 0.4).wait(0.3),
      )
    ),
  );

  // Fade cards, show success
  yield* all(
    label().opacity(0, 0.3),
    goCard().opacity(0, 0.3),
    bizCard().opacity(0, 0.3),
    plusCard().opacity(0, 0.3),
  );

  yield* all(
    successMsg().opacity(1, 0.5, easeOutBack),
    successMsg().scale(1, 0.5, easeOutBack),
  );

  yield* waitFor(1.5);

  yield* all(successMsg().opacity(0, 0.4));
});
