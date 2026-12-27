/* LanaTimoHome – Theme so früh wie möglich setzen, damit nichts aufblitzt.
   Eigene Datei statt Inline-Skript, damit die Content-Security-Policy kein 'unsafe-inline' braucht. */
try {
  const t = localStorage.getItem('theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
} catch (e) { /* kein Speicher */ }
