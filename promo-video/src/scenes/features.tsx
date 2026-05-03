import {makeScene2D, Rect, Txt, Circle} from '@motion-canvas/2d';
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

const GREEN = '#00c896';
const BG = '#0a0a0a';
const WHITE = '#ffffff';
const GRAY = '#888888';
const CARD_BG = '#141414';
const RED = '#ff3b30';

const PLANS = [
  {
    name: 'GO',
    base: 'ChatGPT Go — $8/mois',
    oldPrice: '1 990',
    discount: '-10%',
    price: '1 790',
    features: ['GPT-5 accès standard', '300 messages / mois', 'Edahabia ou CIB', 'Facture DZD'],
    popular: false,
  },
  {
    name: 'PLUS',
    base: 'ChatGPT Plus — $20/mois',
    oldPrice: '2 490',
    discount: '-20%',
    price: '1 990',
    features: ['GPT-5 complet', '1 000 messages / mois', 'Images DALL-E', 'Support WhatsApp'],
    popular: true,
  },
  {
    name: 'BUSINESS',
    base: 'ChatGPT Business — $30/user',
    oldPrice: '3 490',
    discount: '-10%',
    price: '3 140',
    features: ['GPT-5 complet', '3 000 messages / mois', '3 utilisateurs inclus', 'Support dédié'],
    popular: false,
  },
];

export default makeScene2D(function* (view) {
  view.fill(BG);

  const sectionTag = createRef<Txt>();
  const title = createRef<Txt>();
  const cards = createRefArray<Rect>();
  const cursor = createRef<Txt>();

  view.add(
    <>
      <Txt
        ref={sectionTag}
        text={'💰 TARIFS — OFFRE DE LANCEMENT'}
        fontSize={16}
        fontWeight={600}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        letterSpacing={2}
        y={-310}
        opacity={0}
      />
      <Txt
        ref={title}
        text={'Choisissez votre plan'}
        fontSize={46}
        fontWeight={900}
        fill={WHITE}
        fontFamily={'Arial, sans-serif'}
        y={-260}
        opacity={0}
      />

      {PLANS.map((plan, i) => (
        <Rect
          ref={cards}
          width={300}
          height={340}
          radius={16}
          fill={CARD_BG}
          stroke={plan.popular ? GREEN : '#2a2a2a'}
          lineWidth={plan.popular ? 2 : 1}
          x={(i - 1) * 330}
          y={30}
          opacity={0}
          scale={0.88}
          shadowColor={plan.popular ? GREEN + '33' : 'rgba(0,0,0,0)'}
          shadowBlur={plan.popular ? 40 : 0}
        >
          {/* Popular badge */}
          {plan.popular && (
            <Rect
              width={110}
              height={28}
              radius={14}
              fill={GREEN}
              y={-183}
            >
              <Txt
                text={'POPULAIRE'}
                fontSize={12}
                fontWeight={700}
                fill={'#000'}
                fontFamily={'Arial, sans-serif'}
                letterSpacing={1}
              />
            </Rect>
          )}

          {/* Plan name */}
          <Txt
            text={plan.name}
            fontSize={20}
            fontWeight={700}
            fill={GRAY}
            fontFamily={'Arial, sans-serif'}
            y={plan.popular ? -148 : -138}
          />

          {/* Base info */}
          <Txt
            text={plan.base}
            fontSize={12}
            fill={GRAY}
            fontFamily={'Arial, sans-serif'}
            y={plan.popular ? -118 : -108}
          />

          {/* Old price + discount */}
          <Rect layout gap={8} alignItems={'center'} y={plan.popular ? -88 : -78}>
            <Txt
              text={plan.oldPrice + ' DZD'}
              fontSize={14}
              fill={GRAY}
              fontFamily={'Arial, sans-serif'}
              opacity={0.5}
            />
            <Rect padding={[3, 8]} radius={10} fill={RED}>
              <Txt
                text={plan.discount}
                fontSize={12}
                fontWeight={700}
                fill={WHITE}
                fontFamily={'Arial, sans-serif'}
              />
            </Rect>
          </Rect>

          {/* Price */}
          <Rect layout gap={4} alignItems={'baseline'} y={plan.popular ? -42 : -32}>
            <Txt
              text={plan.price}
              fontSize={plan.popular ? 52 : 44}
              fontWeight={900}
              fill={plan.popular ? GREEN : WHITE}
              fontFamily={'Arial, sans-serif'}
            />
            <Txt
              text={'DZD'}
              fontSize={18}
              fontWeight={600}
              fill={GRAY}
              fontFamily={'Arial, sans-serif'}
            />
          </Rect>

          <Txt
            text={'/ mois · offre de lancement'}
            fontSize={12}
            fill={GRAY}
            fontFamily={'Arial, sans-serif'}
            y={plan.popular ? 20 : 28}
          />

          {/* Features */}
          {plan.features.map((f, fi) => (
            <Txt
              text={'✓  ' + f}
              fontSize={13}
              fill={plan.popular ? WHITE : GRAY}
              fontFamily={'Arial, sans-serif'}
              y={plan.popular ? 55 + fi * 26 : 63 + fi * 26}
            />
          ))}

          {/* CTA */}
          <Rect
            width={240}
            height={44}
            radius={22}
            fill={plan.popular ? GREEN : 'rgba(0,0,0,0)'}
            stroke={plan.popular ? 'rgba(0,0,0,0)' : '#2a2a2a'}
            lineWidth={1}
            y={148}
          >
            <Txt
              text={'Réserver ma place →'}
              fontSize={14}
              fontWeight={700}
              fill={plan.popular ? '#000' : GRAY}
              fontFamily={'Arial, sans-serif'}
            />
          </Rect>
        </Rect>
      ))}

      {/* Cursor emoji */}
      <Txt ref={cursor} text={'👆'} fontSize={36} opacity={0} x={0} y={200} />
    </>,
  );

  // Animate section tag
  yield* all(
    sectionTag().opacity(1, 0.5),
    sectionTag().y(-300, 0.5, easeOutCubic),
  );
  yield* all(
    title().opacity(1, 0.6),
    title().y(-250, 0.6, easeOutCubic),
  );

  yield* waitFor(0.2);

  // Cards fan in
  yield* sequence(
    0.15,
    ...cards.map((card) =>
      all(card.opacity(1, 0.5, easeOutCubic), card.scale(1, 0.5, easeOutCubic)),
    ),
  );

  yield* waitFor(0.8);

  // Cursor points to PLUS plan
  yield* all(cursor().opacity(1, 0.3), cursor().y(170, 0.3));
  yield* cursor().y(155, 0.3, easeInOutCubic);
  yield* cursor().y(165, 0.2);

  yield* waitFor(1.2);

  // Fade out
  yield* all(
    sectionTag().opacity(0, 0.5),
    title().opacity(0, 0.5),
    cursor().opacity(0, 0.3),
    ...cards.map((c) => c.opacity(0, 0.5)),
  );
});
