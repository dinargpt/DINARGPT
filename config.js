// ════════════════════════════════════════════════════════════════
// CONFIG.JS — DinarGPT · Fichier de configuration central
// Modifie UNIQUEMENT ce fichier pour changer les paramètres globaux
// ════════════════════════════════════════════════════════════════

const DINARGPT_CONFIG = {

  // ── SUPABASE ──────────────────────────────────────────────────
  supabase: {
    url: 'https://orxbgdqgewyrgmazopll.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9yeGJnZHFnZXd5cmdtYXpvcGxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4MDUxMDMsImV4cCI6MjA5NDM4MTEwM30.eBKDCKgpff9XMnFsUFVSoAULbKiQCQ-eAW4XhIF1RNg',
  },

  // ── BACKEND IA (AI/ML API) ────────────────────────────────────
  // ⚠️ AUCUNE clé API ici. Tous les appels IA passent par nos
  //    fonctions serveur (/api/*), qui détiennent la clé via les
  //    variables d'environnement Vercel (AIMLAPI_KEY). Le navigateur
  //    n'appelle JAMAIS api.aimlapi.com directement.
  endpoints: {
    chat:         '/api/chat',
    generateFile: '/api/generate-file',
  },

  // Libellés d'affichage uniquement — le choix RÉEL du modèle est
  // décidé côté serveur (cf. lib/models.mjs). Sert au sélecteur
  // discret de l'interface (§6).
  models: {
    auto:     { label: 'Auto (recommandé)', hint: 'DinarGPT choisit le meilleur modèle selon ta demande' },
    claude:   { label: 'Claude',   brand: 'claude'   },
    chatgpt:  { label: 'GPT',      brand: 'chatgpt'  },
    gemini:   { label: 'Gemini',   brand: 'gemini'   },
    deepseek: { label: 'DeepSeek', brand: 'deepseek' },
  },

  // ── CATALOGUE DE MODÈLES — sélecteur 2 niveaux (§4.2) ─────────
  // Variantes VERSIONNÉES (étiquette = vrai modèle appelé, honnêteté §3).
  // ⚠️ Les `id` DOIVENT rester alignés avec lib/models.mjs (PLAN_MODELS /
  //    VISION_CAPABLE / whitelist). À confirmer sur la Model Database
  //    AI/ML API si un ID est refusé (un mauvais ID échoue proprement,
  //    il ne route jamais vers un autre modèle).
  //    `cr` = crédits INDICATIFS (affichage seul, aucun débit réel).
  //    `key` = valeur envoyée comme aiChoice (compatible pickModel).
  MODELS_CATALOG: [
    { key:'chatgpt', name:'GPT', color:'#10b981', tiers:[
      { id:'openai/gpt-5.6-sol',             capLabel:'5.6 Sol',   sp:'avancé',          cr:9, vision:true },
      { id:'openai/gpt-5.6-terra',           capLabel:'5.6 Terra', sp:'équilibré',       cr:5, vision:true },
      { id:'openai/gpt-5.6-luna',            capLabel:'5.6 Luna',  sp:'rapide & éco',    cr:2, vision:true },
    ]},
    { key:'claude', name:'Claude', color:'#d98a5b', tiers:[
      { id:'anthropic/claude-opus-5',   capLabel:'Opus 5',   sp:'le plus puissant', cr:10, vision:true },
      { id:'anthropic/claude-sonnet-5', capLabel:'Sonnet 5', sp:'équilibré',        cr:5,  vision:true },
      { id:'claude-haiku-4-5',          capLabel:'Haiku 4.5',sp:'rapide & éco',     cr:2,  vision:true },
    ]},
    { key:'gemini', name:'Gemini', color:'#5b9df0', tiers:[
      { id:'google/gemini-3-1-pro-preview',  capLabel:'3 Pro',   sp:'avancé',       cr:5, vision:true },
      { id:'google/gemini-3-5-flash',        capLabel:'3 Flash', sp:'rapide & éco', cr:2, vision:true },
    ]},
    { key:'deepseek', name:'DeepSeek', color:'#7c83ff', tiers:[
      { id:'deepseek/deepseek-non-thinking-v3.2-exp', capLabel:'V3.2', sp:'rapide & éco',         cr:1, vision:false },
      { id:'deepseek-reasoner',                       capLabel:'R1',   sp:'raisonnement',         cr:2, vision:false },
    ]},
  ],

  // ── MODÈLES IMAGE (§7) — données seules ; UI dédiée = itération 3 ──
  IMAGE_MODELS: [
    { id:'flux/schnell',      label:'Flux Schnell', cr:3 },
    { id:'flux-pro',          label:'Flux Pro',     cr:8 },
    { id:'openai/gpt-image-2',label:'GPT Image 2',  cr:10 },
  ],

  // ── PLANS & TARIFS — 3 PALIERS (§4) ───────────────────────────
  // ⚠️ Modifie ici pour changer les prix sur tout le site.
  //    Les quotas (premiumPerDay / imagesPerMonth) doivent rester
  //    alignés avec lib/models.mjs (PLAN_LIMITS) côté serveur.
  //    `messages` = ancien compteur mensuel (barre legacy de l'UI).
  plans: {
    // ── ESSAI GRATUIT (freemium) ──────────────────────────────────
    // Tout nouvel inscrit reçoit 100 000 tokens + accès à TOUS les modèles.
    // Le coût réel reste ≈ 0,20 $ max grâce à la pondération (cf. tokens_meta).
    // ⚠️ Nécessite docs/freemium.sql (contrainte members_plan_check + 'free').
    free: {
      label: 'Gratuit',
      price: 0,
      freeTrial: true,
      premiumPerDay: 50,     // garde-fou de pic (le vrai plafond = le pool)
      imagesPerMonth: 0,
      files: false,
      messages: 0,
      tokens: 100000,        // pool d'essai (pondéré) — 100 000 tokens offerts
      features: [
        '100 000 tokens offerts',
        'Accès à TOUTES les IA (ChatGPT, Claude, Gemini, DeepSeek)',
        'Sans carte bancaire',
        'Essai immédiat',
      ]
    },
    standard: {
      label: 'Standard',
      price: 990,            // DZD / mois
      premiumPerDay: 2,      // garde-fou de pic journalier (non affiché)
      imagesPerMonth: 0,
      files: false,
      messages: 60,          // barre legacy (déprécié)
      tokens: 1000000,       // pool de tokens / mois (pondéré, cf. tokens_meta)
      features: [
        'Toutes les IA (ChatGPT, Claude, Gemini, DeepSeek)',
        '1 000 000 tokens / mois',
        'Modèles éco rapides (consomment très peu)',
        'Edahabia · CIB · BaridiMob',
        'Facture officielle DZD',
      ]
    },
    pro: {
      label: 'Pro',
      price: 3100,           // DZD / mois
      popular: true,
      premiumPerDay: 20,
      imagesPerMonth: 50,
      files: true,
      messages: 600,
      tokens: 2000000,
      features: [
        'Modèles premium : GPT-5, Claude, Gemini Pro',
        '2 000 000 tokens / mois',
        '50 images / mois',
        'Génération de fichiers (Excel, Word, PPT, PDF)',
        'Support WhatsApp prioritaire',
      ]
    },
    expert: {
      label: 'Expert',
      price: 6000,           // DZD / mois
      premiumPerDay: 100,
      imagesPerMonth: 200,
      video: 10,
      files: true,
      messages: 3000,
      tokens: 6000000,
      features: [
        'Toutes les IA + Multi-AI',
        '6 000 000 tokens / mois',
        '200 images / mois + vidéo (10/mois)',
        'Génération de fichiers (Excel, Word, PPT, PDF)',
        'Support dédié 24/7',
      ]
    },
  },

  // ── POOL DE TOKENS PONDÉRÉ (MIROIR d'affichage) ───────────────────
  // ⚠️ La FACTURATION utilise lib/models.mjs (serveur) — source de vérité.
  //    Ce miroir sert UNIQUEMENT à l'UI (badge « consomme Nx », tooltips).
  //    Garder synchronisé avec MODEL_WEIGHTS de lib/models.mjs.
  tokens_meta: {
    referenceCostPer1M: 2,            // $/1M — base du dimensionnement du pool
    note: 'Un seul pool, tous les modèles. Les modèles avancés consomment plus vite (ils sont plus puissants).',
    weights: {
      'deepseek-chat': 0.15,
      'deepseek-reasoner': 0.5,
      'deepseek/deepseek-non-thinking-v3.2-exp': 0.15,
      'gemini-2.5-flash': 1,
      'google/gemini-3-5-flash': 1,
      'openai/gpt-5.6-luna': 0.8,
      'claude-haiku-4-5': 2,
      'google/gemini-3-1-pro-preview': 4,
      'openai/gpt-5.6-terra': 7.8,
      'anthropic/claude-sonnet-5': 6.5,
      'openai/gpt-5.6-sol': 13,
      'anthropic/claude-opus-5': 16.3,
      // legacy (conversations déjà créées avec un ancien modèle)
      'openai/gpt-5-mini-2025-08-07': 1,
      'openai/gpt-5-1': 5.5,
      'openai/gpt-5-2': 5.5,
      'anthropic/claude-sonnet-4-6-20260218': 5.5,
      'claude-opus-4-8': 9,
    },
  },

  // ── SEUILS DÉGRADATION ────────────────────────────────────────
  thresholds: {
    warningAt:     0.80,  // Avertissement à 80% consommé
    fallbackAt:    1.00,  // Bascule DeepSeek à 100%
    reminderEvery: 3,     // Rappel toutes les X msgs en mode éco
  },

  // ── PAIEMENT (SlickPay) ───────────────────────────────────────
  // ⚠️ AUCUNE clé ici. Le paiement passe par /api/payment/* (clés
  //    slickpaypublic / slickpayprivate côté serveur uniquement).
  //    Le tunnel d'abonnement est subscribe.html.
  subscribeUrl: 'subscribe.html',

  // ── BRANDING ──────────────────────────────────────────────────
  brand: {
    name: 'DinarGPT',
    loginUrl:  'login.html',
    signupUrl: 'signup.html',
    appUrl:    'app.html',
    homeUrl:   'index.html',
    agentsUrl: 'agents.html',
    termsUrl:  'terms.html',
    whatsapp:  'https://wa.me/213XXXXXXXXX', // ← Mets ton numéro WhatsApp
  },

  // ── LANGUES SUPPORTÉES ────────────────────────────────────────
  languages: ['fr', 'ar', 'en'],
  defaultLang: 'fr',

  // ── COULEURS PAR IA ───────────────────────────────────────────
  aiColors: {
    chatgpt:  { primary: '#10a37f', soft: 'rgba(16,163,127,.12)',  border: 'rgba(16,163,127,.3)'  },
    claude:   { primary: '#d97757', soft: 'rgba(217,119,87,.12)',  border: 'rgba(217,119,87,.3)'  },
    gemini:   { primary: '#4285F4', soft: 'rgba(66,133,244,.12)',  border: 'rgba(66,133,244,.3)'  },
    deepseek: { primary: '#4D6BFE', soft: 'rgba(77,107,254,.12)',  border: 'rgba(77,107,254,.3)'  },
  },

  // ── AGENTS IA SPÉCIALISÉS ─────────────────────────────────────
  // Modifie ici pour ajouter / modifier des agents
  agents: [
    {
      id: 'redacteur',
      emoji: '✍️',
      name_fr: 'Rédacteur Pro',
      name_ar: 'كاتب محترف',
      name_en: 'Pro Writer',
      desc_fr: 'Rédige des emails, articles, posts LinkedIn et bien plus',
      desc_ar: 'كتابة رسائل إلكترونية ومقالات ومنشورات احترافية',
      desc_en: 'Write emails, articles, LinkedIn posts and more',
      color: '#10a37f',
      ai: 'chatgpt',
      prompt: 'Tu es un expert en rédaction professionnelle. Tu rédiges des textes clairs, percutants et adaptés au contexte de l\'utilisateur. Tu proposes toujours plusieurs variantes.',
      tags_fr: ['Email', 'Article', 'LinkedIn', 'CV'],
      examples_fr: ['Rédige un email de relance client', 'Écris un post LinkedIn engageant', 'Aide moi à améliorer ce texte'],
    },
    {
      id: 'developpeur',
      emoji: '💻',
      name_fr: 'Dev Assistant',
      name_ar: 'مساعد المطور',
      name_en: 'Dev Assistant',
      desc_fr: 'Code, débogue et explique n\'importe quel langage de programmation',
      desc_ar: 'برمجة وتصحيح وشرح أي لغة برمجة',
      desc_en: 'Code, debug and explain any programming language',
      color: '#d97757',
      ai: 'claude',
      prompt: 'Tu es un expert développeur senior. Tu écris du code propre, bien commenté et optimisé. Tu expliques chaque décision technique. Tu supportes Python, JS, PHP, Java, et plus.',
      tags_fr: ['Python', 'JavaScript', 'PHP', 'Debug'],
      examples_fr: ['Crée une fonction Python pour...', 'Débogue ce code', 'Explique ce que fait ce script'],
    },
    {
      id: 'traducteur',
      emoji: '🌍',
      name_fr: 'Traducteur Expert',
      name_ar: 'مترجم خبير',
      name_en: 'Expert Translator',
      desc_fr: 'Traduit et adapte vos textes en arabe, français, anglais et plus',
      desc_ar: 'ترجمة وتكييف النصوص بالعربية والفرنسية والإنجليزية',
      desc_en: 'Translate and adapt your texts in Arabic, French, English and more',
      color: '#4285F4',
      ai: 'gemini',
      prompt: 'Tu es un traducteur expert multilingue. Tu traduis avec précision en préservant le ton et le style. Tu maîtrises l\'arabe (darija et standard), le français, l\'anglais et l\'espagnol.',
      tags_fr: ['Arabe', 'Français', 'Anglais', 'Darija'],
      examples_fr: ['Traduis ce texte en arabe', 'Traduis en anglais formel', 'Adapte ce message pour WhatsApp'],
    },
    {
      id: 'analyste',
      emoji: '📊',
      name_fr: 'Analyste Business',
      name_ar: 'محلل الأعمال',
      name_en: 'Business Analyst',
      desc_fr: 'Analyse vos données, rédige des rapports et propose des stratégies',
      desc_ar: 'تحليل البيانات وإعداد التقارير واقتراح الاستراتيجيات',
      desc_en: 'Analyze data, write reports and propose strategies',
      color: '#4D6BFE',
      ai: 'deepseek',
      prompt: 'Tu es un analyste business senior. Tu analyses les données avec rigueur, identifies les tendances clés et proposes des recommandations actionnables. Tu structures tes réponses en tableaux et bullet points.',
      tags_fr: ['Rapport', 'Stratégie', 'KPI', 'Excel'],
      examples_fr: ['Analyse ces chiffres de vente', 'Rédige un rapport mensuel', 'Propose une stratégie de croissance'],
    },
    {
      id: 'juridique',
      emoji: '⚖️',
      name_fr: 'Assistant Juridique',
      name_ar: 'المساعد القانوني',
      name_en: 'Legal Assistant',
      desc_fr: 'Comprends les contrats, rédige des courriers juridiques et obtiens des conseils légaux',
      desc_ar: 'فهم العقود وصياغة المراسلات القانونية والحصول على المشورة القانونية',
      desc_en: 'Understand contracts, draft legal letters and get legal advice',
      color: '#10a37f',
      ai: 'chatgpt',
      prompt: 'Tu es un assistant juridique expert en droit algérien et droit des affaires. Tu expliques les termes juridiques en langage simple, tu analyses les contrats et tu rédiges des courriers formels. ⚠️ Tu rappelles toujours que tes conseils ne remplacent pas un avocat.',
      tags_fr: ['Contrat', 'Courrier', 'Droit', 'Commerce'],
      examples_fr: ['Analyse ce contrat', 'Rédige une mise en demeure', 'Explique cette clause juridique'],
    },
    {
      id: 'marketing',
      emoji: '🚀',
      name_fr: 'Marketing Digital',
      name_ar: 'التسويق الرقمي',
      name_en: 'Digital Marketing',
      desc_fr: 'Crée des campagnes, des publicités et du contenu qui convertissent',
      desc_ar: 'إنشاء حملات وإعلانات ومحتوى يحقق نتائج',
      desc_en: 'Create campaigns, ads and content that convert',
      color: '#d97757',
      ai: 'claude',
      prompt: 'Tu es un expert en marketing digital spécialisé dans le marché algérien. Tu crées des stratégies de contenu pour Instagram, Facebook, TikTok et LinkedIn. Tu rédiges des publicités qui convertissent et tu analyses les tendances du marché local.',
      tags_fr: ['Instagram', 'Facebook', 'TikTok', 'Pub'],
      examples_fr: ['Crée une campagne Facebook', 'Rédige 5 idées de posts Instagram', 'Écris un texte publicitaire'],
    },
  ],

  // ── TRADUCTIONS ───────────────────────────────────────────────
  i18n: {
    fr: {
      // Navigation
      nav_login: 'Connexion',
      nav_signup: 'Créer un compte',
      nav_member: 'Déjà membre',
      // App
      new_chat: 'Nouvelle conversation',
      send: 'Envoyer',
      logout: 'Déconnexion',
      messages_left: 'Messages restants',
      eco_mode: 'Mode économique activé',
      recharge: 'Recharger',
      copy: 'Copier',
      copied: '✓ Copié',
      // Login
      login_title: 'Bon retour 👋',
      login_sub: 'Connecte toi pour accéder à ton IA',
      email: 'Email',
      password: 'Mot de passe',
      login_btn: 'Se connecter',
      forgot: 'Mot de passe oublié ?',
      // Terms
      terms_title: 'Avant de commencer',
      terms_accept: 'J\'accepte les conditions d\'utilisation',
      terms_continue: 'Continuer',
      // Agents
      agents_title: 'Assistants IA Spécialisés',
      agents_sub: 'Des IA entraînées pour des tâches précises',
      try_agent: 'Utiliser cet assistant',
      // ── Interface de chat ──
      sb_conversations:'Conversations', sb_search_ph:'Rechercher…', sb_new:'Nouveau',
      sb_empty:'Tes conversations apparaîtront ici 💬', conv_default:'Nouvelle conversation',
      grp_pinned:'📌 Épinglées', grp_today:"Aujourd'hui", grp_yesterday:'Hier',
      grp_7days:'7 derniers jours', grp_30days:'30 derniers jours', grp_older:'Plus ancien',
      arch_back:'Retour aux conversations', arch_empty:'Aucune conversation archivée', arch_view:'Archivées',
      ttl_pin:'Épingler', ttl_unpin:'Désépingler', ttl_rename:'Renommer',
      ttl_archive:'Archiver', ttl_unarchive:'Désarchiver', ttl_delete:'Supprimer',
      composer_ph:'Demandez à DinarGPT de créer, analyser ou résumer…', auto_mode:'Mode Auto',
      m_files_photos:'Ajouter des photos et fichiers', m_files:'Ajouter des fichiers',
      m_image:'Créer une image', m_artifacts:'Artifacts — page web ou app',
      m_web:'Recherche sur le Web', m_recent:'Fichiers récents', m_deep:'Recherche approfondie', m_more:'Plus',
      badge_soon:'Bientôt', badge_on:'Activé',
      f_images:'Images', f_pdf:'PDF', f_office:'Excel, Word, PowerPoint', f_text:'Texte, CSV, JSON, Code', f_novision:'Sans vision', f_title:'Ajouter des fichiers',
      wlc_title:'Bonjour, je suis DinarGPT', wlc_sub:'Ton assistant Multi-IA. Pose ta question ou choisis un exemple :',
      sugg_email:'Rédige un email professionnel de relance client',
      sugg_excel:'Crée un tableau Excel de suivi de trésorerie sur 12 mois',
      sugg_translate:'Traduis ce texte en arabe et en anglais',
      sugg_ideas:"Donne-moi 5 idées de posts Instagram pour mon business",
      act_copy:'Copier', act_speak:'Lire à voix haute', act_regen:'Régénérer (choisir le modèle)',
      act_good:'Bonne réponse', act_bad:'Réponse à améliorer', act_continue:'Continuer', act_edit:'Modifier le message',
      rv_code:'Afficher le code', rv_code_hide:'Masquer le code', rv_struct:'Inspecter le contenu', rv_struct_hide:'Masquer le contenu', f_ready:'prêt en', f_gen:'Génération',
      palette_ph:'Tape une commande…', p_new:'Nouvelle conversation', p_search:'Rechercher dans les conversations',
      p_personalize:'Personnalisation', p_install:"Installer l'application",
      p_export_md:'Exporter la conversation (Markdown)', p_export_pdf:'Exporter la conversation (PDF)', p_share:'Partager la conversation (lien)',
      p_web_on:'Activer la recherche Web', p_web_off:'Désactiver la recherche Web', p_automode:'Basculer le Mode Auto',
      p_theme_light:'Thème clair', p_theme_dark:'Thème sombre', p_theme_auto:'Thème système (auto)',
      p_text_compact:'Texte : compact', p_text_normal:'Texte : normal', p_text_confort:'Texte : confort',
      p_lang_fr:'Langue : Français', p_lang_ar:'اللغة : العربية', p_lang_en:'Language: English', p_model:'Modèle : ',
      pz_title:'Personnalisation', pz_sub:"DinarGPT s'adaptera à toi dans toutes tes conversations.",
      pz_about:'À propos de toi', pz_style:'Comment veux-tu que DinarGPT réponde ?', pz_memory:'Mémoire — choses à retenir',
      cancel:'Annuler', save:'Enregistrer',
      ttl_new:'Nouvelle conversation', ttl_settings:'Personnalisation', ttl_theme:'Changer de thème',
      ttl_send:'Envoyer', ttl_mic:'Dicter', ttl_plus:"Options d'ajout",
      ttl_scrollbottom:'Descendre en bas', ttl_recharge:'Recharger →',
      ts_saved:'✓ Personnalisation enregistrée — appliquée à tes prochains messages.',
      ts_textsize:'Taille du texte mise à jour.',
      ts_theme_light:'☀️ Thème clair activé.', ts_theme_dark:'🌙 Thème sombre activé.', ts_theme_auto:'🖥️ Thème système activé.',
      ts_no_export:'Aucune conversation à exporter.', ts_pdf_gen:'Génération du PDF…', ts_pdf_fail:"Échec de l'export PDF.",
      ts_no_share:'Aucune conversation à partager.', ts_share_long:'Conversation trop longue pour un lien. Exporte-la en PDF/Markdown à la place.',
      ts_share_copied:'🔗 Lien de partage copié ! (lecture seule)',
      ts_install_na:"Installation indisponible ici (app déjà installée, ou via « Partager → Ajouter à l'écran d'accueil » sur iOS).",
      ts_web_on:'🌐 Recherche Web activée — tes prochains messages chercheront sur le Web et citeront les sources.',
      ts_web_off:'Recherche Web désactivée.',
      ts_files_ignored:'⚠️ Fichier(s) non analysable(s) ignoré(s) : {f}',
      ts_tts_na:'Lecture vocale non supportée par ce navigateur.',
      bar_eco:'⚡ Mode économique actif — ', bar_eco_btn:'Recharger pour retrouver ton IA →',
      bar_quota:'⚡ Quota premium du jour atteint — réponse en mode rapide (DeepSeek). ', bar_upgrade_btn:'Passer à un palier supérieur →',
      warn_eco:'⚡ Mode économique activé — Recharge pour retrouver tes modèles premium',
      warn_pct:'⚠️ {n}% de ton forfait consommé',
      al_extracting:'Analyse du/des fichier(s) en cours, patiente quelques secondes…',
      al_too_big:'Fichier trop grand (max 10 Mo)',
      al_bad_format:'Format non supporté. Formats acceptés : {f}',
      al_too_big_analyze:"Ce fichier fait {s} Mo. La limite d'analyse est de 10 Mo. Compresse le fichier ou copie-colle le texte important.",
      cf_delete:'Supprimer cette conversation ? Cette action est définitive.',
      pr_rename:'Renommer la conversation :',
      ttl_lang:'Changer de langue', ttl_to_light:'Passer en thème clair', ttl_to_dark:'Passer en thème sombre',
    },
    ar: {
      nav_login: 'تسجيل الدخول',
      nav_signup: 'إنشاء حساب',
      nav_member: 'لديك حساب',
      new_chat: 'محادثة جديدة',
      send: 'إرسال',
      logout: 'تسجيل الخروج',
      messages_left: 'الرسائل المتبقية',
      eco_mode: 'الوضع الاقتصادي مفعّل',
      recharge: 'إعادة الشحن',
      copy: 'نسخ',
      copied: '✓ تم النسخ',
      login_title: 'مرحباً بعودتك 👋',
      login_sub: 'سجّل دخولك للوصول إلى ذكائك الاصطناعي',
      email: 'البريد الإلكتروني',
      password: 'كلمة المرور',
      login_btn: 'تسجيل الدخول',
      forgot: 'نسيت كلمة المرور؟',
      terms_title: 'قبل البدء',
      terms_accept: 'أوافق على شروط الاستخدام',
      terms_continue: 'متابعة',
      agents_title: 'مساعدو الذكاء الاصطناعي المتخصصون',
      agents_sub: 'ذكاء اصطناعي مدرّب لمهام محددة',
      try_agent: 'استخدم هذا المساعد',
      // ── واجهة المحادثة ──
      sb_conversations:'المحادثات', sb_search_ph:'بحث…', sb_new:'جديد',
      sb_empty:'ستظهر محادثاتك هنا 💬', conv_default:'محادثة جديدة',
      grp_pinned:'📌 المثبّتة', grp_today:'اليوم', grp_yesterday:'أمس',
      grp_7days:'آخر 7 أيام', grp_30days:'آخر 30 يوماً', grp_older:'أقدم',
      arch_back:'العودة إلى المحادثات', arch_empty:'لا توجد محادثات مؤرشفة', arch_view:'المؤرشفة',
      ttl_pin:'تثبيت', ttl_unpin:'إلغاء التثبيت', ttl_rename:'إعادة تسمية',
      ttl_archive:'أرشفة', ttl_unarchive:'إلغاء الأرشفة', ttl_delete:'حذف',
      composer_ph:'اطلب من DinarGPT أن ينشئ أو يحلّل أو يلخّص…', auto_mode:'الوضع التلقائي',
      m_files_photos:'إضافة صور وملفات', m_files:'إضافة ملفات',
      m_image:'إنشاء صورة', m_artifacts:'Artifacts — صفحة ويب أو تطبيق',
      m_web:'البحث في الويب', m_recent:'الملفات الأخيرة', m_deep:'بحث معمّق', m_more:'المزيد',
      badge_soon:'قريباً', badge_on:'مفعّل',
      f_images:'صور', f_pdf:'PDF', f_office:'Excel وWord وPowerPoint', f_text:'نص، CSV، JSON، كود', f_novision:'بدون رؤية', f_title:'إضافة ملفات',
      wlc_title:'مرحباً، أنا DinarGPT', wlc_sub:'مساعدك متعدّد الذكاءات. اطرح سؤالك أو اختر مثالاً:',
      sugg_email:'اكتب بريداً إلكترونياً احترافياً لمتابعة عميل',
      sugg_excel:'أنشئ جدول Excel لمتابعة الخزينة على 12 شهراً',
      sugg_translate:'ترجم هذا النص إلى العربية والإنجليزية',
      sugg_ideas:'أعطني 5 أفكار لمنشورات إنستغرام لنشاطي التجاري',
      act_copy:'نسخ', act_speak:'قراءة بصوت عالٍ', act_regen:'إعادة التوليد (اختيار النموذج)',
      act_good:'إجابة جيدة', act_bad:'إجابة تحتاج تحسيناً', act_continue:'متابعة', act_edit:'تعديل الرسالة',
      rv_code:'إظهار الكود', rv_code_hide:'إخفاء الكود', rv_struct:'فحص المحتوى', rv_struct_hide:'إخفاء المحتوى', f_ready:'جاهز في', f_gen:'جارٍ الإنشاء',
      palette_ph:'اكتب أمراً…', p_new:'محادثة جديدة', p_search:'البحث في المحادثات',
      p_personalize:'التخصيص', p_install:'تثبيت التطبيق',
      p_export_md:'تصدير المحادثة (Markdown)', p_export_pdf:'تصدير المحادثة (PDF)', p_share:'مشاركة المحادثة (رابط)',
      p_web_on:'تفعيل البحث في الويب', p_web_off:'إيقاف البحث في الويب', p_automode:'تبديل الوضع التلقائي',
      p_theme_light:'الوضع الفاتح', p_theme_dark:'الوضع الداكن', p_theme_auto:'وضع النظام (تلقائي)',
      p_text_compact:'النص: مضغوط', p_text_normal:'النص: عادي', p_text_confort:'النص: مريح',
      p_lang_fr:'Langue : Français', p_lang_ar:'اللغة : العربية', p_lang_en:'Language: English', p_model:'النموذج: ',
      pz_title:'التخصيص', pz_sub:'سيتكيّف DinarGPT معك في كل محادثاتك.',
      pz_about:'نبذة عنك', pz_style:'كيف تريد أن يجيب DinarGPT؟', pz_memory:'الذاكرة — أشياء يجب تذكّرها',
      cancel:'إلغاء', save:'حفظ',
      ttl_new:'محادثة جديدة', ttl_settings:'التخصيص', ttl_theme:'تغيير السمة',
      ttl_send:'إرسال', ttl_mic:'إملاء صوتي', ttl_plus:'خيارات الإضافة',
      ttl_scrollbottom:'النزول للأسفل', ttl_recharge:'إعادة الشحن ←',
      ts_saved:'✓ تم حفظ التخصيص — سيُطبَّق على رسائلك القادمة.',
      ts_textsize:'تم تحديث حجم النص.',
      ts_theme_light:'☀️ تم تفعيل الوضع الفاتح.', ts_theme_dark:'🌙 تم تفعيل الوضع الداكن.', ts_theme_auto:'🖥️ تم تفعيل وضع النظام.',
      ts_no_export:'لا توجد محادثة للتصدير.', ts_pdf_gen:'جارٍ إنشاء PDF…', ts_pdf_fail:'فشل تصدير PDF.',
      ts_no_share:'لا توجد محادثة للمشاركة.', ts_share_long:'المحادثة طويلة جداً للرابط. صدّرها بصيغة PDF/Markdown بدلاً من ذلك.',
      ts_share_copied:'🔗 تم نسخ رابط المشاركة! (للقراءة فقط)',
      ts_install_na:'التثبيت غير متاح هنا (التطبيق مثبّت بالفعل، أو عبر « مشاركة ← إضافة إلى الشاشة الرئيسية » على iOS).',
      ts_web_on:'🌐 تم تفعيل البحث في الويب — ستبحث رسائلك القادمة في الويب وتذكر المصادر.',
      ts_web_off:'تم إيقاف البحث في الويب.',
      ts_files_ignored:'⚠️ تم تجاهل ملف(ات) غير قابلة للتحليل: {f}',
      ts_tts_na:'القراءة الصوتية غير مدعومة في هذا المتصفح.',
      bar_eco:'⚡ الوضع الاقتصادي مفعّل — ', bar_eco_btn:'أعد الشحن لاستعادة ذكائك الاصطناعي ←',
      bar_quota:'⚡ تم بلوغ الحصة المميزة اليومية — الرد بالوضع السريع (DeepSeek). ', bar_upgrade_btn:'الترقية إلى باقة أعلى ←',
      warn_eco:'⚡ الوضع الاقتصادي مفعّل — أعد الشحن لاستعادة النماذج المميزة',
      warn_pct:'⚠️ تم استهلاك {n}% من باقتك',
      al_extracting:'جارٍ تحليل الملف(ات)، انتظر بضع ثوانٍ…',
      al_too_big:'الملف كبير جداً (الحد الأقصى 10 ميغابايت)',
      al_bad_format:'صيغة غير مدعومة. الصيغ المقبولة: {f}',
      al_too_big_analyze:'حجم هذا الملف {s} ميغابايت. حد التحليل 10 ميغابايت. اضغط الملف أو انسخ النص المهم.',
      cf_delete:'حذف هذه المحادثة؟ لا يمكن التراجع عن هذا الإجراء.',
      pr_rename:'إعادة تسمية المحادثة:',
      ttl_lang:'تغيير اللغة', ttl_to_light:'التبديل إلى الوضع الفاتح', ttl_to_dark:'التبديل إلى الوضع الداكن',
    },
    en: {
      nav_login: 'Login',
      nav_signup: 'Create account',
      nav_member: 'Already a member',
      new_chat: 'New conversation',
      send: 'Send',
      logout: 'Logout',
      messages_left: 'Messages left',
      eco_mode: 'Economy mode activated',
      recharge: 'Recharge',
      copy: 'Copy',
      copied: '✓ Copied',
      login_title: 'Welcome back 👋',
      login_sub: 'Login to access your AI',
      email: 'Email',
      password: 'Password',
      login_btn: 'Login',
      forgot: 'Forgot password?',
      terms_title: 'Before you start',
      terms_accept: 'I accept the terms of service',
      terms_continue: 'Continue',
      agents_title: 'Specialized AI Assistants',
      agents_sub: 'AI trained for specific tasks',
      try_agent: 'Use this assistant',
      // ── Chat interface ──
      sb_conversations:'Conversations', sb_search_ph:'Search…', sb_new:'New',
      sb_empty:'Your conversations will appear here 💬', conv_default:'New conversation',
      grp_pinned:'📌 Pinned', grp_today:'Today', grp_yesterday:'Yesterday',
      grp_7days:'Last 7 days', grp_30days:'Last 30 days', grp_older:'Older',
      arch_back:'Back to conversations', arch_empty:'No archived conversations', arch_view:'Archived',
      ttl_pin:'Pin', ttl_unpin:'Unpin', ttl_rename:'Rename',
      ttl_archive:'Archive', ttl_unarchive:'Unarchive', ttl_delete:'Delete',
      composer_ph:'Ask DinarGPT to create, analyze or summarize…', auto_mode:'Auto Mode',
      m_files_photos:'Add photos & files', m_files:'Add files',
      m_image:'Create an image', m_artifacts:'Artifacts — web page or app',
      m_web:'Web search', m_recent:'Recent files', m_deep:'Deep research', m_more:'More',
      badge_soon:'Soon', badge_on:'On',
      f_images:'Images', f_pdf:'PDF', f_office:'Excel, Word, PowerPoint', f_text:'Text, CSV, JSON, Code', f_novision:'No vision', f_title:'Add files',
      wlc_title:"Hi, I'm DinarGPT", wlc_sub:'Your multi-AI assistant. Ask a question or pick an example:',
      sugg_email:'Write a professional client follow-up email',
      sugg_excel:'Create an Excel cash-flow tracker over 12 months',
      sugg_translate:'Translate this text into Arabic and English',
      sugg_ideas:'Give me 5 Instagram post ideas for my business',
      act_copy:'Copy', act_speak:'Read aloud', act_regen:'Regenerate (choose model)',
      act_good:'Good response', act_bad:'Needs improvement', act_continue:'Continue', act_edit:'Edit message',
      rv_code:'Show code', rv_code_hide:'Hide code', rv_struct:'Inspect content', rv_struct_hide:'Hide content', f_ready:'ready in', f_gen:'Generating',
      palette_ph:'Type a command…', p_new:'New conversation', p_search:'Search conversations',
      p_personalize:'Personalization', p_install:'Install the app',
      p_export_md:'Export conversation (Markdown)', p_export_pdf:'Export conversation (PDF)', p_share:'Share conversation (link)',
      p_web_on:'Enable web search', p_web_off:'Disable web search', p_automode:'Toggle Auto Mode',
      p_theme_light:'Light theme', p_theme_dark:'Dark theme', p_theme_auto:'System theme (auto)',
      p_text_compact:'Text: compact', p_text_normal:'Text: normal', p_text_confort:'Text: comfort',
      p_lang_fr:'Langue : Français', p_lang_ar:'اللغة : العربية', p_lang_en:'Language: English', p_model:'Model: ',
      pz_title:'Personalization', pz_sub:'DinarGPT will adapt to you across all your conversations.',
      pz_about:'About you', pz_style:'How should DinarGPT respond?', pz_memory:'Memory — things to remember',
      cancel:'Cancel', save:'Save',
      ttl_new:'New conversation', ttl_settings:'Personalization', ttl_theme:'Switch theme',
      ttl_send:'Send', ttl_mic:'Dictate', ttl_plus:'Add content',
      ttl_scrollbottom:'Scroll to bottom', ttl_recharge:'Recharge →',
      ts_saved:'✓ Personalization saved — applied to your next messages.',
      ts_textsize:'Text size updated.',
      ts_theme_light:'☀️ Light theme on.', ts_theme_dark:'🌙 Dark theme on.', ts_theme_auto:'🖥️ System theme on.',
      ts_no_export:'No conversation to export.', ts_pdf_gen:'Generating PDF…', ts_pdf_fail:'PDF export failed.',
      ts_no_share:'No conversation to share.', ts_share_long:'Conversation too long for a link. Export it as PDF/Markdown instead.',
      ts_share_copied:'🔗 Share link copied! (read-only)',
      ts_install_na:'Install unavailable here (app already installed, or via "Share → Add to Home Screen" on iOS).',
      ts_web_on:'🌐 Web search on — your next messages will search the web and cite sources.',
      ts_web_off:'Web search off.',
      ts_files_ignored:'⚠️ Unreadable file(s) skipped: {f}',
      ts_tts_na:'Text-to-speech not supported in this browser.',
      bar_eco:'⚡ Economy mode active — ', bar_eco_btn:'Recharge to get your AI back →',
      bar_quota:'⚡ Daily premium quota reached — fast mode (DeepSeek). ', bar_upgrade_btn:'Upgrade to a higher plan →',
      warn_eco:'⚡ Economy mode on — recharge to get your premium models back',
      warn_pct:'⚠️ {n}% of your plan used',
      al_extracting:'Analyzing file(s), please wait a few seconds…',
      al_too_big:'File too large (max 10 MB)',
      al_bad_format:'Unsupported format. Accepted formats: {f}',
      al_too_big_analyze:'This file is {s} MB. The analysis limit is 10 MB. Compress it or paste the important text.',
      cf_delete:'Delete this conversation? This action is permanent.',
      pr_rename:'Rename conversation:',
      ttl_lang:'Change language', ttl_to_light:'Switch to light theme', ttl_to_dark:'Switch to dark theme',
    }
  },
};

// ── COMPAT ASCENDANTE : anciens noms de paliers en base ──────────
// (membres déjà enregistrés en 'starter' / 'business')
DINARGPT_CONFIG.plans.starter  = DINARGPT_CONFIG.plans.standard;
DINARGPT_CONFIG.plans.business = DINARGPT_CONFIG.plans.expert;

// ── HELPER : obtenir la langue courante ──
function getLang() {
  return localStorage.getItem('dinargpt_lang') || DINARGPT_CONFIG.defaultLang;
}

// ── HELPER : traduction ──
function t(key) {
  const lang = getLang();
  return DINARGPT_CONFIG.i18n[lang]?.[key] || DINARGPT_CONFIG.i18n['fr'][key] || key;
}

// ── HELPER : appliquer RTL si arabe ──
function applyLangDir() {
  const lang = getLang();
  document.documentElement.setAttribute('lang', lang);
  document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  if (lang === 'ar') {
    document.body.style.fontFamily = "'Cairo', 'Inter', sans-serif";
  }
}

// Export
if (typeof module !== 'undefined') module.exports = DINARGPT_CONFIG;
