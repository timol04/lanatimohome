import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// --- Schutz gegen Anfragen ins interne Netz (SSRF) ---------------------------------
// Die Function holt fremde Seiten ab. Ohne Prüfung könnte ein Link auf interne Adressen
// (localhost, 10.x, 169.254.x Metadaten-Dienst usw.) zeigen. Darum: Name auflösen, jede
// Adresse prüfen, Weiterleitungen selbst verfolgen und jede Station erneut prüfen.
function isPrivateIPv4(ip: string): boolean {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
function isPrivateIPv6(ip: string): boolean {
  const x = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (x === '::' || x === '::1') return true;
  const v4 = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return isPrivateIPv4(v4[1]);
  if (x.startsWith('::ffff:') || x.startsWith('64:ff9b:')) return true;
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x);
}
async function assertPublicUrl(u: URL): Promise<void> {
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Ungültige URL');
  if (u.username || u.password) throw new Error('Ungültige URL');
  if (u.port && !['80', '443', '8080', '8443'].includes(u.port)) throw new Error('Port nicht erlaubt');
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') ||
      host.endsWith('.internal') || host.endsWith('.lan') || host.endsWith('.home.arpa') || !host.includes('.') && !host.includes(':')) {
    throw new Error('Interne Adresse nicht erlaubt');
  }
  if (/^[\d.]+$/.test(host)) { if (isPrivateIPv4(host)) throw new Error('Interne Adresse nicht erlaubt'); return; }
  if (host.includes(':')) { if (isPrivateIPv6(host)) throw new Error('Interne Adresse nicht erlaubt'); return; }
  // DNS prüfen. Falls die Laufzeit keine DNS-Abfrage erlaubt, bleibt es bei der Namensprüfung oben
  // (Supabase lässt aus Edge Functions ohnehin keine privaten Netze zu).
  let unsupported = 0;
  const lookup = async (type: 'A' | 'AAAA'): Promise<string[]> => {
    try { return await Deno.resolveDns(host, type); }
    catch (e) { if (e?.name !== 'NotFound') unsupported++; return []; }
  };
  const [v4, v6] = await Promise.all([lookup('A'), lookup('AAAA')]);
  if (v4.some(isPrivateIPv4) || v6.some(isPrivateIPv6)) throw new Error('Interne Adresse nicht erlaubt');
  if (!v4.length && !v6.length && unsupported === 0) throw new Error('Adresse nicht gefunden');
}
// fetch mit eigener Weiterleitungs-Verfolgung (max. 5), Zeitlimit 10 s
async function safeFetch(start: string, init: RequestInit): Promise<Response> {
  let current = new URL(start);
  for (let hop = 0; hop <= 5; hop++) {
    await assertPublicUrl(current);
    const res = await fetch(current.href, { ...init, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      await res.body?.cancel();
      current = new URL(loc, current);
      continue;
    }
    return res;
  }
  throw new Error('Zu viele Weiterleitungen');
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const jsonError = (message: string, status: number) =>
    new Response(JSON.stringify({ error: message }), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  try {
    // Nur eingeloggte User dürfen scannen (sonst kann jeder die Function als offenen Proxy nutzen)
    const userRes = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
      headers: {
        Authorization: req.headers.get('Authorization') ?? '',
        apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? ''
      }
    });
    if (!userRes.ok) return jsonError('Nicht angemeldet', 401);

    const { url, mode } = await req.json();
    if (!url) return jsonError('No URL provided', 400);

    // Nur normale Web-Links erlauben
    let parsed: URL;
    try { parsed = new URL(url); } catch { return jsonError('Ungültige URL', 400); }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return jsonError('Ungültige URL', 400);
    try { await assertPublicUrl(parsed); } catch (e) { return jsonError(e.message, 400); }

    let html = '';
    let microlinkData = null;
    
    // 1. Direkter Fetch
    const response = await safeFetch(parsed.href, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'de-CH,de;q=0.9,en;q=0.8'
      }
    });
    
    if (response.ok) {
      html = await response.text();
    } else {
      console.log(`Direct fetch failed (${response.status}), trying corsproxy.io...`);
      // 2. Fallback: Corsproxy
      const corsRes = await fetch(`https://corsproxy.io/?${encodeURIComponent(url)}`);
      if (corsRes.ok) {
        html = await corsRes.text();
      } else {
        console.log(`Corsproxy failed (${corsRes.status}), trying allorigins...`);
        // 3. Fallback: AllOrigins
        const allRes = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`);
        if (allRes.ok) {
          const allJson = await allRes.json();
          html = allJson.contents || '';
        } else {
           console.log(`Allorigins failed, trying microlink...`);
           // 4. Fallback: Microlink
           const mlResponse = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
           if (mlResponse.ok) {
             const mlJson = await mlResponse.json();
             if (mlJson.status === 'success') microlinkData = mlJson.data;
           }
        }
      }
    }

    if (!html && !microlinkData) {
      throw new Error(`Alle Scraping-Versuche für diese URL (z.B. Galaxus) wurden durch Bot-Schutz blockiert.`);
    }

    // Kochbuch: die Seite selbst zurückgeben, die App liest die Rezept-Angaben (schema.org/Recipe) daraus
    if (mode === 'html') {
      return new Response(JSON.stringify({ html: html.slice(0, 3_000_000) }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Regex-basiertes Auslesen der Meta-Tags
    // Wenn Microlink erfolgreich war, nutzen wir deren Daten
    if (microlinkData) {
      let title = microlinkData.title || '';
      let image = microlinkData.image?.url || microlinkData.logo?.url || '';
      let description = microlinkData.description || '';
      let price = ''; // Microlink extrahiert standardmäßig keine Preise

      if (title.includes('Galaxus') || title.includes('digitec')) {
        title = title.split('- Galaxus')[0].split('| Galaxus')[0].split('- digitec')[0].trim();
      }

      return new Response(JSON.stringify({ title, image, description, price }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // --- NORMALER ABLAUF (Wenn direkter Fetch erfolgreich war) ---
    const getMeta = (regexList) => {
      for (const regex of regexList) {
        const match = html.match(regex);
        if (match && match[1]) return match[1].replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
      }
      return '';
    };

    let title = getMeta([
      /<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i,
      /<meta[^>]*content="([^"]+)"[^>]*property="og:title"/i,
      /<meta[^>]*name="twitter:title"[^>]*content="([^"]+)"/i,
      /<title[^>]*>([^<]+)<\/title>/i
    ]);

    let image = getMeta([
      /<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i,
      /<meta[^>]*content="([^"]+)"[^>]*property="og:image"/i,
      /<meta[^>]*name="twitter:image"[^>]*content="([^"]+)"/i
    ]);

    let description = getMeta([
      /<meta[^>]*property="og:description"[^>]*content="([^"]+)"/i,
      /<meta[^>]*content="([^"]+)"[^>]*property="og:description"/i,
      /<meta[^>]*name="description"[^>]*content="([^"]+)"/i
    ]);

    let priceAmount = getMeta([
      /<meta[^>]*property="product:price:amount"[^>]*content="([^"]+)"/i,
      /<meta[^>]*content="([^"]+)"[^>]*property="product:price:amount"/i
    ]);
    let priceCurrency = getMeta([/<meta[^>]*property="product:price:currency"[^>]*content="([^"]+)"/i]);
    
    let price = '';
    if (priceAmount) {
      price = `${priceAmount} ${priceCurrency || 'CHF'}`;
    } else {
      const jsonLdPriceMatch = html.match(/"price"\s*:\s*"?(\d+[\.\,]\d{0,2})"?/i);
      if (jsonLdPriceMatch && jsonLdPriceMatch[1] && jsonLdPriceMatch[1] !== '0') {
        price = `CHF ${jsonLdPriceMatch[1]}`;
      } else {
        const chfMatch = html.match(/(?:CHF|Fr\.)\s*([1-9]\d*[\.\,]\d{2}|[1-9]\d*)/i);
        if (chfMatch) price = `CHF ${chfMatch[1]}`;
      }
    }

    if (title.includes('IKEA')) {
      title = title.split('-')[0].trim();
    }
    
    if (image && image.startsWith('//')) {
      image = 'https:' + image;
    } else if (image && image.startsWith('/')) {
      try {
        const urlObj = new URL(url);
        image = urlObj.origin + image;
      } catch(e) {}
    }

    if (image && !/^https?:\/\//i.test(image)) image = '';

    return new Response(JSON.stringify({
      title,
      image,
      description,
      price
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
