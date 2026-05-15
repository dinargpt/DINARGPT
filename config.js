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

  // ── OPENROUTER ────────────────────────────────────────────────
  openrouter: {
    key: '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',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
  },

  // ── MODÈLES ───────────────────────────────────────────────────
  apis: {
    claude:   { model: 'anthropic/claude-sonnet-4-5'    },
    chatgpt:  { model: 'openai/gpt-4o'                  },
    gemini:   { model: 'google/gemini-2.0-flash-001'    },
    deepseek: { model: 'deepseek/deepseek-chat'         },
    fallback: { model: 'deepseek/deepseek-chat'         }, // Mode éco
  },

  // ── PLANS & TARIFS ────────────────────────────────────────────
  // ⚠️ Modifie ici pour changer les prix sur tout le site
  plans: {
    starter: {
      messages: 150,
      label: 'Starter',
      price: 990,        // DZD / mois
      features: [
        '150 messages / mois',
        'Accès à ton IA choisie',
        'Historique des conversations',
        'Support par email',
      ]
    },
    pro: {
      messages: 500,
      label: 'Pro',
      price: 2490,       // DZD / mois
      popular: true,
      features: [
        '500 messages / mois',
        'Accès à ton IA choisie',
        'Historique illimité',
        'Mode économique si quota épuisé',
        'Support prioritaire WhatsApp',
      ]
    },
    business: {
      messages: 1500,
      label: 'Business',
      price: 5990,       // DZD / mois
      features: [
        '1500 messages / mois',
        'Accès à toutes les IAs',
        'Historique illimité',
        'Assistants IA spécialisés',
        'Support dédié 24/7',
        'Facturation entreprise',
      ]
    },
  },

  // ── SEUILS DÉGRADATION ────────────────────────────────────────
  thresholds: {
    warningAt:     0.80,  // Avertissement à 80% consommé
    fallbackAt:    1.00,  // Bascule DeepSeek à 100%
    reminderEvery: 3,     // Rappel toutes les X msgs en mode éco
  },

  // ── SLICKPAY ──────────────────────────────────────────────────
  slickpay: {
    publicKey: 'REMPLACE_PAR_TA_CLE_SLICKPAY',
    sandbox: true,
    baseUrl: 'https://devapi.slick-pay.com/api/v2',
  },

  // ── BRANDING ──────────────────────────────────────────────────
  brand: {
    name: 'DinarGPT',
    loginUrl:  'login.html',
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
    }
  },
};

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
