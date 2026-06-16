// ════════════════════════════════════════════════════════════════
// lib/webSearch.mjs — Recherche Web (Tavily) côté serveur
//
// Quand l'utilisateur active « Recherche sur le Web », /api/chat lance
// une recherche sur sa question, puis INJECTE les résultats dans le
// contexte du modèle (qui répond en citant les sources). La clé Tavily
// ne quitte jamais le serveur (TAVILY_API_KEY, variable d'env Vercel).
// Compatible runtime edge (fetch only).
// ════════════════════════════════════════════════════════════════

export function webSearchConfigured() {
  return !!process.env.TAVILY_API_KEY;
}

// Lance une recherche Tavily → liste normalisée [{ n, title, url, content }].
// Renvoie [] si non configuré ou si aucun résultat. Lève en cas d'erreur API.
export async function tavilySearch(query, { maxResults = 5 } = {}) {
  const key = process.env.TAVILY_API_KEY;
  const q = String(query || '').trim();
  if (!key || !q) return [];

  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: key,
      query: q.slice(0, 400),
      search_depth: 'basic',
      max_results: maxResults,
      include_answer: false,
    }),
  });
  if (!res.ok) throw new Error(`Tavily ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);

  const data = await res.json();
  return (data.results || []).slice(0, maxResults).map((r, i) => ({
    n: i + 1,
    title: String(r.title || '').slice(0, 200),
    url: String(r.url || ''),
    content: String(r.content || '').slice(0, 800),
  }));
}

// Construit le bloc système (contexte + consignes de citation) à injecter.
// Retourne null si pas de résultats exploitables.
export function buildSearchContext(query, results) {
  if (!Array.isArray(results) || !results.length) return null;
  const block = results.map(r => `[${r.n}] ${r.title}\nURL: ${r.url}\n${r.content}`).join('\n\n');
  return (
    `RÉSULTATS DE RECHERCHE WEB pour « ${String(query).slice(0, 200)} » (utilise-les comme source à jour) :\n\n` +
    block +
    `\n\nCONSIGNES :\n` +
    `- Réponds à la question en t'appuyant PRIORITAIREMENT sur ces résultats.\n` +
    `- Cite tes sources dans le texte avec [n] (ex. [1], [2]).\n` +
    `- Termine TOUJOURS par une section "## Sources" listant les sources utilisées au format "[n] [titre](url)".\n` +
    `- Si les résultats ne répondent pas à la question, dis-le honnêtement plutôt que d'inventer.`
  );
}
