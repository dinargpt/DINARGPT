import {makeScene2D, Rect, Txt, Circle} from '@motion-canvas/2d';
import {
  createRef,
  createRefArray,
  createSignal,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeOutBack,
  easeInOutCubic,
  Reference,
} from '@motion-canvas/core';

const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#555555';
const DIM = 0.15;
const LIT = 1.0;

const AIS = [
  {name: 'ChatGPT',  dot: '#10a37f', bg: '#0d1f1a', border: '#10a37f', avatar: '🤖'},
  {name: 'Claude',   dot: '#d97757', bg: '#1f100d', border: '#d97757', avatar: '🔶'},
  {name: 'Gemini',   dot: '#4285f4', bg: '#0d1020', border: '#4285f4', avatar: '✨'},
  {name: 'DeepSeek', dot: '#7c6af7', bg: '#13101f', border: '#7c6af7', avatar: '🔮'},
];

// Positions: top-left, top-right, bottom-left, bottom-right
const POS = [
  {x: -460, y: -220},
  {x:  460, y: -220},
  {x: -460, y:  220},
  {x:  460, y:  220},
];

// Conversation script: [speakerIdx, message]
const SCRIPT: [number, string][] = [
  [0, "C'est quoi dinargpt.com ? 🤔"],
  [1, "Un site qui règle le problème des Algériens sans Visa ! Accès à toutes les IA, payé en Dinar 🇩🇿"],
  [2, "Attends... toutes les IA ? Même moi ?! 😱"],
  [3, "Oui ! ChatGPT, Claude, Gemini, moi — 1990 DZD/mois. Zéro Visa, zéro galère ✅"],
  [0, "Les Algériens ont enfin accès à nous tous ? 🤯"],
  [1, "Légal, local, en Dinars. C'est dinargpt.com 🇩🇿"],
];

function* typewrite(sig: (v: string) => void, getter: () => string, text: string, speed = 0.032) {
  for (let i = 1; i <= text.length; i++) {
    sig(text.slice(0, i));
    yield* waitFor(speed);
  }
}

export default makeScene2D(function* (view) {
  view.fill(BG);

  const windows = createRefArray<Rect>();
  const glows = createRefArray<Circle>();
  const nameTxts = createRefArray<Txt>();
  const msgTxts = createRefArray<Txt>();
  const prevMsgTxts = createRefArray<Txt>();
  const typingDots = createRefArray<Rect>();

  // Signals for message text per window
  const msgSignals = AIS.map(() => createSignal(''));
  const prevMsgSignals = AIS.map(() => createSignal(''));

  view.add(
    <>
      {AIS.map((ai, i) => (
        <Rect
          ref={windows}
          width={500}
          height={290}
          radius={20}
          fill={ai.bg}
          stroke={ai.border + '66'}
          lineWidth={1.5}
          x={POS[i].x}
          y={POS[i].y}
          opacity={0}
          scale={0.85}
          shadowColor={ai.border + '00'}
          shadowBlur={0}
        >
          {/* Header */}
          <Rect
            width={500}
            height={44}
            radius={[20, 20, 0, 0]}
            fill={ai.border + '18'}
            y={-123}
            layout
            alignItems={'center'}
            gap={10}
            padding={[0, 16]}
          >
            <Circle width={12} height={12} fill={ai.dot} />
            <Txt
              ref={nameTxts}
              text={ai.name}
              fontSize={15}
              fontWeight={700}
              fill={WHITE}
              fontFamily={'Arial, sans-serif'}
            />
            <Txt
              text={ai.avatar}
              fontSize={15}
            />
          </Rect>

          {/* Previous message (grayed) */}
          <Rect
            width={460}
            minHeight={32}
            radius={12}
            fill={'rgba(255,255,255,0.04)'}
            y={-60}
            layout
            alignItems={'center'}
            padding={[8, 14]}
          >
            <Txt
              ref={prevMsgTxts}
              text={prevMsgSignals[i]}
              fontSize={13}
              fill={'#333333'}
              fontFamily={'Arial, sans-serif'}
              textWrap
              width={430}
            />
          </Rect>

          {/* Current message bubble */}
          <Rect
            width={460}
            minHeight={44}
            radius={[14, 14, 14, 4]}
            fill={ai.border + '22'}
            stroke={ai.border + '44'}
            lineWidth={1}
            y={50}
            layout
            alignItems={'center'}
            padding={[10, 14]}
          >
            <Txt
              ref={msgTxts}
              text={msgSignals[i]}
              fontSize={14}
              fill={WHITE}
              fontFamily={'Arial, sans-serif'}
              textWrap
              width={430}
            />
          </Rect>

          {/* Typing dots */}
          <Rect
            ref={typingDots}
            width={56}
            height={28}
            radius={14}
            fill={'rgba(255,255,255,0.06)'}
            y={120}
            opacity={0}
            layout
            alignItems={'center'}
            gap={5}
            padding={[0, 12]}
          >
            <Circle width={7} height={7} fill={ai.dot} />
            <Circle width={7} height={7} fill={ai.dot} opacity={0.6} />
            <Circle width={7} height={7} fill={ai.dot} opacity={0.3} />
          </Rect>

          {/* Glow circle (behind) */}
          <Circle
            ref={glows}
            width={300}
            height={300}
            fill={ai.border + '00'}
          />
        </Rect>
      ))}
    </>,
  );

  // ── Helper: spotlight one speaker ──
  function* spotlight(activeIdx: number) {
    yield* all(
      ...windows.map((w, i) =>
        all(
          w.opacity(i === activeIdx ? LIT : DIM, 0.35, easeInOutCubic),
          w.scale(i === activeIdx ? 1.04 : 0.96, 0.35, easeInOutCubic),
          w.shadowColor(
            i === activeIdx ? AIS[i].border + '55' : AIS[i].border + '00',
            0.35,
          ),
          w.shadowBlur(i === activeIdx ? 50 : 0, 0.35),
        ),
      ),
    );
  }

  // ── Intro: all windows appear ──
  yield* sequence(
    0.1,
    ...windows.map((w) =>
      all(w.opacity(0.4, 0.4, easeOutBack), w.scale(1, 0.4, easeOutBack)),
    ),
  );

  yield* waitFor(0.4);

  // ── Conversation ──
  for (const [speakerIdx, message] of SCRIPT) {
    // Spotlight the speaker
    yield* spotlight(speakerIdx);

    // Show typing dots briefly
    yield* typingDots[speakerIdx].opacity(1, 0.2);
    yield* waitFor(0.5);
    yield* typingDots[speakerIdx].opacity(0, 0.15);

    // Move previous msg, clear current
    prevMsgSignals[speakerIdx](msgSignals[speakerIdx]());
    msgSignals[speakerIdx]('');

    // Typewrite the new message
    yield* (function* () {
      const text = message;
      for (let i = 1; i <= text.length; i++) {
        msgSignals[speakerIdx](text.slice(0, i));
        yield* waitFor(0.028);
      }
    })();

    yield* waitFor(0.9);
  }

  // ── All lit up at the end ──
  yield* all(
    ...windows.map((w, i) =>
      all(
        w.opacity(1, 0.4),
        w.scale(1, 0.3),
        w.shadowColor(AIS[i].border + '66', 0.4),
        w.shadowBlur(50, 0.4),
      ),
    ),
  );

  yield* waitFor(0.5);

  // ── Fade out to ending scene ──
  yield* all(...windows.map(w => w.opacity(0, 0.5)));
});
