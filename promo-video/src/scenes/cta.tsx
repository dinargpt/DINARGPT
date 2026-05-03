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
const CARD_BG = '#141414';
const RED = '#ff3b30';
const EDAHABIA_BLUE = '#1a4fa0';

export default makeScene2D(function* (view) {
  view.fill(BG);

  // Payment screen elements
  const paymentCard = createRef<Rect>();
  const payLabel = createRef<Txt>();
  const clientInfo = createRef<Rect>();
  const amountLabel = createRef<Txt>();
  const amount = createRef<Txt>();
  const planLabel = createRef<Txt>();
  const edahabiaRow = createRef<Rect>();
  const edahabiaCheck = createRef<Circle>();
  const cibRow = createRef<Rect>();
  const payBtn = createRef<Rect>();
  const payBtnTxt = createRef<Txt>();

  // Success screen
  const successCard = createRef<Rect>();
  const checkCircle = createRef<Circle>();
  const checkMark = createRef<Txt>();
  const successTitle = createRef<Txt>();
  const successSub = createRef<Txt>();
  const successPlan = createRef<Rect>();

  // Final CTA
  const finalLogo = createRef<Rect>();
  const finalSlogan = createRef<Txt>();
  const finalBtn = createRef<Rect>();
  const finalBtnTxt = createRef<Txt>();
  const finalUrl = createRef<Txt>();
  const badge = createRef<Rect>();

  view.add(
    <>
      {/* ── PAYMENT CARD ── */}
      <Rect
        ref={paymentCard}
        width={420}
        height={460}
        radius={24}
        fill={CARD_BG}
        stroke={'#2a2a2a'}
        lineWidth={1}
        opacity={0}
        scale={0.85}
        shadowColor={'rgba(0,200,150,0.15)'}
        shadowBlur={60}
      >
        {/* Header */}
        <Rect
          width={380}
          height={50}
          fill={'rgba(0,0,0,0)'}
          y={-175}
          layout
          gap={10}
          alignItems={'center'}
        >
          <Rect width={32} height={32} radius={16} fill={GREEN}>
            <Txt text={'C'} fontSize={18} fontWeight={900} fill={'#000'} fontFamily={'Arial'} />
          </Rect>
          <Rect layout direction={'column'} gap={2}>
            <Txt text={'Chargily Pay'} fontSize={16} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
            <Txt text={'Paiement sécurisé'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} />
          </Rect>
        </Rect>

        {/* Client info */}
        <Rect
          ref={clientInfo}
          width={380}
          height={70}
          radius={10}
          fill={'#1e1e1e'}
          y={-100}
          layout
          gap={0}
          direction={'column'}
          padding={14}
        >
          <Rect layout justifyContent={'space-between'} width={352}>
            <Txt text={'Client'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} />
            <Txt text={'Karim B.'} fontSize={12} fontWeight={600} fill={WHITE} fontFamily={'Arial, sans-serif'} />
          </Rect>
          <Rect layout justifyContent={'space-between'} width={352} marginTop={8}>
            <Txt text={'Plan'} fontSize={12} fill={GRAY} fontFamily={'Arial, sans-serif'} />
            <Txt text={'Plus'} fontSize={12} fontWeight={700} fill={GREEN} fontFamily={'Arial, sans-serif'} />
          </Rect>
        </Rect>

        {/* Amount */}
        <Txt
          ref={amountLabel}
          text={'MONTANT À PAYER'}
          fontSize={11}
          fill={GRAY}
          fontFamily={'Arial, sans-serif'}
          letterSpacing={2}
          y={-18}
        />
        <Rect layout gap={6} alignItems={'baseline'} y={28}>
          <Txt
            ref={amount}
            text={'1 990'}
            fontSize={58}
            fontWeight={900}
            fill={WHITE}
            fontFamily={'Arial, sans-serif'}
          />
          <Txt text={'DZD'} fontSize={22} fontWeight={700} fill={GRAY} fontFamily={'Arial, sans-serif'} />
        </Rect>
        <Txt
          ref={planLabel}
          text={'DinarGPT — ChatGPT Plus'}
          fontSize={13}
          fill={GRAY}
          fontFamily={'Arial, sans-serif'}
          y={72}
        />

        {/* Edahabia row */}
        <Rect
          ref={edahabiaRow}
          width={380}
          height={54}
          radius={12}
          fill={'rgba(26,79,160,0.15)'}
          stroke={EDAHABIA_BLUE}
          lineWidth={1.5}
          y={128}
          layout
          alignItems={'center'}
          gap={12}
          padding={[0, 16]}
        >
          <Rect width={38} height={26} radius={4} fill={EDAHABIA_BLUE}>
            <Txt text={'E'} fontSize={16} fontWeight={900} fill={WHITE} fontFamily={'Arial'} />
          </Rect>
          <Rect layout direction={'column'} gap={2} grow={1}>
            <Txt text={'Edahabia'} fontSize={15} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
            <Txt text={'Algérie Poste · CCP'} fontSize={11} fill={GRAY} fontFamily={'Arial, sans-serif'} />
          </Rect>
          <Circle
            ref={edahabiaCheck}
            width={22}
            height={22}
            fill={GREEN}
            opacity={0}
          >
            <Txt text={'✓'} fontSize={13} fontWeight={900} fill={'#000'} fontFamily={'Arial'} />
          </Circle>
        </Rect>

        {/* CIB row */}
        <Rect
          ref={cibRow}
          width={380}
          height={54}
          radius={12}
          fill={'#1e1e1e'}
          stroke={'#2a2a2a'}
          lineWidth={1}
          y={192}
          layout
          alignItems={'center'}
          gap={12}
          padding={[0, 16]}
        >
          <Rect width={38} height={26} radius={4} fill={RED}>
            <Txt text={'CIB'} fontSize={10} fontWeight={900} fill={WHITE} fontFamily={'Arial'} />
          </Rect>
          <Rect layout direction={'column'} gap={2} grow={1}>
            <Txt text={'Carte CIB'} fontSize={15} fontWeight={700} fill={WHITE} fontFamily={'Arial, sans-serif'} />
            <Txt text={'Banques algériennes'} fontSize={11} fill={GRAY} fontFamily={'Arial, sans-serif'} />
          </Rect>
        </Rect>

        {/* Pay button */}
        <Rect
          ref={payBtn}
          width={380}
          height={50}
          radius={25}
          fill={GREEN}
          y={258}
          shadowColor={GREEN + '66'}
          shadowBlur={20}
        >
          <Txt
            ref={payBtnTxt}
            text={'Payer maintenant →'}
            fontSize={16}
            fontWeight={700}
            fill={'#000'}
            fontFamily={'Arial, sans-serif'}
          />
        </Rect>
      </Rect>

      {/* ── SUCCESS CARD ── */}
      <Rect
        ref={successCard}
        width={420}
        height={340}
        radius={24}
        fill={CARD_BG}
        stroke={GREEN}
        lineWidth={2}
        opacity={0}
        scale={0.85}
        shadowColor={GREEN + '44'}
        shadowBlur={60}
      >
        <Circle
          ref={checkCircle}
          width={80}
          height={80}
          fill={GREEN}
          y={-100}
          scale={0}
        >
          <Txt ref={checkMark} text={'✓'} fontSize={40} fontWeight={900} fill={'#000'} fontFamily={'Arial'} />
        </Circle>
        <Txt
          ref={successTitle}
          text={'Paiement confirmé !'}
          fontSize={30}
          fontWeight={900}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
          y={-10}
          opacity={0}
        />
        <Txt
          ref={successSub}
          text={'Bienvenue sur DinarGPT 🎉'}
          fontSize={20}
          fill={GRAY}
          fontFamily={'Arial, sans-serif'}
          y={35}
          opacity={0}
        />
        <Rect
          width={280}
          height={44}
          radius={22}
          fill={'rgba(0,200,150,0.1)'}
          stroke={GREEN}
          lineWidth={1}
          y={95}
          opacity={0}
          ref={successPlan as any}
        >
          <Txt
            text={'Plan PLUS · 1 990 DZD/mois'}
            fontSize={15}
            fontWeight={600}
            fill={GREEN}
            fontFamily={'Arial, sans-serif'}
          />
        </Rect>
      </Rect>

      {/* ── FINAL CTA ── */}
      <Rect ref={finalLogo} y={-240} opacity={0} layout gap={0} alignItems={'center'}>
        <Txt text={'Dinar'} fontSize={60} fontWeight={900} fill={WHITE} fontFamily={'Arial, sans-serif'} />
        <Txt text={'GPT'} fontSize={60} fontWeight={900} fill={GREEN} fontFamily={'Arial, sans-serif'} />
      </Rect>

      <Txt
        ref={finalSlogan}
        text={"L'IA mondiale, enfin en Algérie."}
        fontSize={30}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        y={-165}
        opacity={0}
      />

      <Rect
        ref={badge}
        width={260}
        height={38}
        radius={19}
        fill={'rgba(255,59,48,0.15)'}
        stroke={RED}
        lineWidth={1}
        y={-110}
        opacity={0}
      >
        <Txt
          text={'🔥  -20% · Offre de lancement'}
          fontSize={14}
          fontWeight={600}
          fill={RED}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      <Rect
        ref={finalBtn}
        width={380}
        height={60}
        radius={30}
        fill={RED}
        y={-40}
        opacity={0}
        scale={0.9}
        shadowColor={RED + '66'}
        shadowBlur={30}
      >
        <Txt
          ref={finalBtnTxt}
          text={'🔥  Réserver ma place — GRATUIT'}
          fontSize={18}
          fontWeight={700}
          fill={WHITE}
          fontFamily={'Arial, sans-serif'}
        />
      </Rect>

      <Txt
        ref={finalUrl}
        text={'dinargpt.com'}
        fontSize={26}
        fontWeight={700}
        fill={GREEN}
        fontFamily={'Arial, sans-serif'}
        letterSpacing={2}
        y={50}
        opacity={0}
      />
    </>,
  );

  // ── PAYMENT ANIMATION ──
  yield* all(
    paymentCard().opacity(1, 0.6, easeOutCubic),
    paymentCard().scale(1, 0.6, easeOutCubic),
  );

  yield* waitFor(1.0);

  // Edahabia selected
  yield* edahabiaCheck().opacity(1, 0.3);

  yield* waitFor(0.6);

  // Button click
  yield* all(
    payBtn().scale(0.96, 0.1),
    payBtn().shadowBlur(40, 0.1),
  );
  yield* all(
    payBtn().scale(1, 0.1),
    payBtn().shadowBlur(20, 0.1),
  );

  yield* waitFor(0.4);

  // Transition to success
  yield* paymentCard().opacity(0, 0.4, easeInCubic);

  yield* all(
    successCard().opacity(1, 0.5, easeOutCubic),
    successCard().scale(1, 0.5, easeOutCubic),
  );

  // Check appears
  yield* all(
    checkCircle().scale(1, 0.4, easeOutCubic),
  );

  yield* waitFor(0.2);

  yield* sequence(
    0.15,
    all(successTitle().opacity(1, 0.4)),
    all(successSub().opacity(1, 0.4)),
    all(successPlan().opacity(1, 0.4)),
  );

  yield* waitFor(1.2);

  // Transition to final CTA
  yield* successCard().opacity(0, 0.5, easeInCubic);

  yield* waitFor(0.1);

  yield* sequence(
    0.1,
    all(finalLogo().opacity(1, 0.6, easeOutCubic), finalLogo().y(-230, 0.6, easeOutCubic)),
    all(finalSlogan().opacity(1, 0.5), finalSlogan().y(-155, 0.5, easeOutCubic)),
    all(badge().opacity(1, 0.4), badge().y(-100, 0.4, easeOutCubic)),
    all(finalBtn().opacity(1, 0.5, easeOutCubic), finalBtn().scale(1, 0.5, easeOutCubic)),
    all(finalUrl().opacity(1, 0.5), finalUrl().y(40, 0.5, easeOutCubic)),
  );

  // Button pulse
  yield* waitFor(0.5);
  yield* all(finalBtn().scale(1.04, 0.2, easeInOutCubic), finalBtn().shadowBlur(50, 0.2));
  yield* all(finalBtn().scale(1, 0.2, easeInOutCubic), finalBtn().shadowBlur(30, 0.2));
  yield* waitFor(0.4);
  yield* all(finalBtn().scale(1.04, 0.2, easeInOutCubic), finalBtn().shadowBlur(50, 0.2));
  yield* all(finalBtn().scale(1, 0.2, easeInOutCubic), finalBtn().shadowBlur(30, 0.2));

  yield* waitFor(2.0);
});
