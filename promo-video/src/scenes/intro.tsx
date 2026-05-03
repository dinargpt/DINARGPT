import {makeScene2D, Rect, Txt, Circle} from '@motion-canvas/2d';
import {
  createRef,
  all,
  sequence,
  waitFor,
  easeOutCubic,
  easeInCubic,
  easeInOutCubic,
} from '@motion-canvas/core';

const GREEN = '#00c896';
const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#888888';

export default makeScene2D(function* (view) {
  view.fill(BG);

  const lockIcon = createRef<Txt>();
  const blockedText = createRef<Txt>();
  const models = createRef<Rect>();
  const m1 = createRef<Txt>();
  const m2 = createRef<Txt>();
  const m3 = createRef<Txt>();
  const m4 = createRef<Txt>();
  const line = createRef<Rect>();
  const logoRect = createRef<Rect>();
  const logoDinar = createRef<Txt>();
  const logoGPT = createRef<Txt>();
  const slogan1 = createRef<Txt>();
  const slogan2 = createRef<Txt>();
  const sub = createRef<Txt>();

  view.add(
    <>
      {/* Problem: blocked */}
      <Txt
        ref={lockIcon}
        text={'🔒'}
        fontSize={80}
        y={-180}
        opacity={0}
      />
      <Txt
        ref={blockedText}
        text={'ChatGPT bloqué en Algérie ?'}
        fontSize={38}
        fontWeight={700}
        fill={WHITE}
        fontFamily={'Arial, sans-serif'}
        y={-100}
        opacity={0}
      />

      {/* Model badges */}
      <Rect ref={models} y={-10} opacity={0} layout gap={16} alignItems={'center'}>
        {(['ChatGPT', 'Claude', 'Gemini', 'DeepSeek']).map((name) => (
          <Rect
            padding={[10, 20]}
            radius={20}
            fill={'#1a1a1a'}
            stroke={'#2a2a2a'}
            lineWidth={1}
          >
            <Txt
              text={name + ' ❌'}
              fontSize={18}
              fill={GRAY}
              fontFamily={'Arial, sans-serif'}
            />
          </Rect>
        ))}
      </Rect>

      {/* Divider */}
      <Rect ref={line} width={0} height={2} fill={GREEN} y={80} radius={2} />

      {/* DinarGPT Logo */}
      <Rect ref={logoRect} y={160} opacity={0} scale={0.7} layout gap={0} alignItems={'center'}>
        <Txt
          ref={logoDinar}
          text={'Dinar'}
          fontSize={72}
          fontWeight={900}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
        <Txt
          ref={logoGPT}
          text={'GPT'}
          fontSize={72}
          fontWeight={900}
          fill={GREEN}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      {/* Slogan */}
      <Txt
        ref={slogan1}
        text={'Fini les blocages.'}
        fontSize={42}
        fontWeight={900}
        fill={WHITE}
        fontFamily={'Arial, sans-serif'}
        y={260}
        opacity={0}
      />
      <Txt
        ref={slogan2}
        text={"L'IA mondiale, enfin en Algérie."}
        fontSize={32}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        y={310}
        opacity={0}
      />
      <Txt
        ref={sub}
        text={'Sans Visa. Payez en Dinars.'}
        fontSize={22}
        fontWeight={400}
        fill={GRAY}
        fontFamily={'Arial, sans-serif'}
        y={355}
        opacity={0}
      />
    </>,
  );

  // 1. Problem appears
  yield* all(
    lockIcon().opacity(1, 0.5, easeOutCubic),
    lockIcon().y(-160, 0.5, easeOutCubic),
  );
  yield* all(
    blockedText().opacity(1, 0.5, easeOutCubic),
    blockedText().y(-90, 0.5, easeOutCubic),
  );
  yield* all(
    models().opacity(1, 0.5, easeOutCubic),
    models().y(0, 0.5, easeOutCubic),
  );

  yield* waitFor(1.2);

  // 2. Line separator
  yield* line().width(600, 0.5, easeInOutCubic);

  yield* waitFor(0.2);

  // 3. Problem fades out
  yield* all(
    lockIcon().opacity(0, 0.4),
    blockedText().opacity(0, 0.4),
    models().opacity(0, 0.4),
    line().opacity(0, 0.4),
  );

  // 4. Logo bursts in
  yield* all(
    logoRect().opacity(1, 0.6, easeOutCubic),
    logoRect().scale(1, 0.6, easeOutCubic),
    logoRect().y(140, 0.6, easeOutCubic),
  );

  yield* waitFor(0.2);

  // 5. Slogans appear
  yield* sequence(
    0.1,
    all(slogan1().opacity(1, 0.5), slogan1().y(250, 0.5, easeOutCubic)),
    all(slogan2().opacity(1, 0.5), slogan2().y(300, 0.5, easeOutCubic)),
    all(sub().opacity(1, 0.4), sub().y(345, 0.4, easeOutCubic)),
  );

  yield* waitFor(1.5);

  // 6. Fade out
  yield* all(
    logoRect().opacity(0, 0.5),
    slogan1().opacity(0, 0.5),
    slogan2().opacity(0, 0.5),
    sub().opacity(0, 0.5),
  );
});
