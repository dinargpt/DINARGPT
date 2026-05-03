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
  Vector2,
} from '@motion-canvas/core';

const GREEN = '#00c896';
const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#555555';
const CARD = '#141414';

// AI chat color themes
const AIS = [
  {name: 'ChatGPT',  dot: '#10a37f', bg: '#1a2e27', border: '#10a37f',
   msgs: ['Explique-moi la finance islamique', 'Bien sûr ! La finance islamique est...'],
   from: new Vector2(-1200, -400), x: -360, y: -120},
  {name: 'Claude',   dot: '#d97757', bg: '#2e1f1a', border: '#d97757',
   msgs: ['Rédige un email professionnel', 'Voici un email professionnel...'],
   from: new Vector2(1200, -500), x: 360, y: -60},
  {name: 'Gemini',   dot: '#4285f4', bg: '#1a1f2e', border: '#4285f4',
   msgs: ['Génère une image de coucher de soleil', 'Voici votre image générée...'],
   from: new Vector2(-900, 700), x: -200, y: 220},
  {name: 'DeepSeek', dot: '#7c6af7', bg: '#1e1a2e', border: '#7c6af7',
   msgs: ['Analyse ce code Python', 'Voici mon analyse du code...'],
   from: new Vector2(1100, 600), x: 300, y: 260},
];

function ChatWindow(props: {
  name: string; dot: string; bg: string; border: string;
  msgs: string[]; cardRef: any;
}) {
  return (
    <Rect
      ref={props.cardRef}
      width={340}
      height={200}
      radius={16}
      fill={props.bg}
      stroke={props.border + '88'}
      lineWidth={1.5}
      shadowColor={props.border + '44'}
      shadowBlur={30}
    >
      {/* Header bar */}
      <Rect
        width={340}
        height={40}
        radius={[16, 16, 0, 0]}
        fill={props.border + '22'}
        y={-80}
        layout
        alignItems={'center'}
        gap={8}
        padding={[0, 14]}
      >
        <Circle width={10} height={10} fill={props.dot} />
        <Txt
          text={props.name}
          fontSize={14}
          fontWeight={700}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* User message */}
      <Rect
        width={280}
        height={36}
        radius={[12, 12, 2, 12]}
        fill={props.border + '33'}
        x={30}
        y={-24}
        layout
        alignItems={'center'}
        padding={[0, 12]}
      >
        <Txt
          text={props.msgs[0]}
          fontSize={12}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* AI response */}
      <Rect
        width={280}
        height={36}
        radius={[12, 12, 12, 2]}
        fill={'#2a2a2a'}
        x={-30}
        y={30}
        layout
        alignItems={'center'}
        padding={[0, 12]}
      >
        <Txt
          text={props.msgs[1]}
          fontSize={12}
          fill={GRAY}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* Typing indicator */}
      <Rect
        width={60}
        height={28}
        radius={14}
        fill={'#2a2a2a'}
        x={-120}
        y={75}
        layout
        alignItems={'center'}
        gap={5}
        padding={[0, 12]}
      >
        <Circle width={6} height={6} fill={props.dot} />
        <Circle width={6} height={6} fill={props.dot} opacity={0.6} />
        <Circle width={6} height={6} fill={props.dot} opacity={0.3} />
      </Rect>
    </Rect>
  );
}

export default makeScene2D(function* (view) {
  view.fill(BG);

  const cards = createRefArray<Rect>();
  const headline = createRef<Txt>();
  const sub = createRef<Txt>();
  const glow = createRef<Circle>();

  view.add(
    <>
      {/* Central glow */}
      <Circle
        ref={glow}
        width={500}
        height={500}
        fill={'rgba(0,200,150,0.04)'}
        opacity={0}
      />

      {/* 4 chat windows */}
      {AIS.map((ai, i) => (
        <Rect
          ref={cards}
          x={ai.from.x}
          y={ai.from.y}
          opacity={0}
        >
          <ChatWindow
            cardRef={null}
            name={ai.name}
            dot={ai.dot}
            bg={ai.bg}
            border={ai.border}
            msgs={ai.msgs}
          />
        </Rect>
      ))}

      {/* Central text */}
      <Txt
        ref={headline}
        text={'Tous les modèles IA'}
        fontSize={52}
        fontWeight={900}
        fill={WHITE}
        fontFamily={'Arial, sans-serif'}
        y={-20}
        opacity={0}
      />
      <Txt
        ref={sub}
        text={'Un seul abonnement. En Algérie.'}
        fontSize={28}
        fontWeight={400}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        y={45}
        opacity={0}
      />
    </>,
  );

  // Glow in
  yield* glow().opacity(1, 1.0);

  // Cards fly in from all directions simultaneously
  yield* all(
    ...AIS.map((ai, i) =>
      all(
        cards[i].x(ai.x, 0.7 + i * 0.05, easeOutBack),
        cards[i].y(ai.y, 0.7 + i * 0.05, easeOutBack),
        cards[i].opacity(1, 0.4),
      )
    ),
  );

  yield* waitFor(0.6);

  // Cards shrink to corners to reveal headline
  yield* all(
    cards[0].x(-550, 0.5, easeInOutCubic),
    cards[0].y(-280, 0.5, easeInOutCubic),
    cards[0].scale(0.7, 0.5),
    cards[1].x(550, 0.5, easeInOutCubic),
    cards[1].y(-280, 0.5, easeInOutCubic),
    cards[1].scale(0.7, 0.5),
    cards[2].x(-550, 0.5, easeInOutCubic),
    cards[2].y(280, 0.5, easeInOutCubic),
    cards[2].scale(0.7, 0.5),
    cards[3].x(550, 0.5, easeInOutCubic),
    cards[3].y(280, 0.5, easeInOutCubic),
    cards[3].scale(0.7, 0.5),
  );

  // Headline appears
  yield* sequence(
    0.1,
    all(headline().opacity(1, 0.5, easeOutCubic), headline().y(-30, 0.5, easeOutCubic)),
    all(sub().opacity(1, 0.4, easeOutCubic), sub().y(35, 0.4, easeOutCubic)),
  );

  yield* waitFor(1.5);

  // Fade all
  yield* all(
    glow().opacity(0, 0.5),
    headline().opacity(0, 0.4),
    sub().opacity(0, 0.4),
    ...cards.map(c => c.opacity(0, 0.4)),
  );
});
