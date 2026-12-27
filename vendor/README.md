# Bibliotheken (lokal)

Die App lädt keine Skripte von fremden Servern (CDNs). Die Dateien hier stammen unverändert aus den
npm-Paketen. Die Prüfsumme des Pakets (integrity) ist die, die das npm-Register für diese Version angibt;
sie wurde beim Herunterladen verglichen.

| Datei | Paket | Datei im Paket | npm integrity (Paket) | SHA-256 (Datei) |
|---|---|---|---|---|
| `supabase-2.117.2.js` | `@supabase/supabase-js@2.117.2` | `dist/umd/supabase.js` | `sha512-eSG2VKnHR+Clp1PmidZ1/weJ8PJwoybjva3L2GgKqFG4YDS1Iqmc61psKGZP5xw6OMT2O7ZorPR42PY6q1BOXg==` | `59d39487c3589843b410322d8a3d562ce022aba1e5ccb16898ef3fb2a0da2ecd` |
| `lucide-1.48.0.min.js` | `lucide@1.48.0` | `dist/umd/lucide.min.js` | `sha512-8FglIlGkcIItJjJfLUiqAufUCdbtnTOsdG02/fxXd4oIt+NrcrEVH8t0ZcKAfawxHckorO5qJ9XDfnJbdf0TOg==` | `344d31835187df329541d22325fa9b97f94bb012b520a41b9b4a74a1a4d9c637` |
| `sortable-1.15.7.min.js` | `sortablejs@1.15.7` | `Sortable.min.js` | `sha512-Kk8wLQPlS+yi1ZEf48a4+fzHa4yxjC30M/Sr2AnQu+f/MPwvvX9XjZ6OWejiz8crBsLwSq8GHqaxaET7u6ux0A==` | `bf4241bc73fef7f11c59a283a69fe8051cdd31c6d8ff5a2b9ba219e7831fcf76` |
| `qrcode-generator-2.0.4.js` | `qrcode-generator@2.0.4` | `dist/qrcode.js` | `sha512-mZSiP6RnbHl4xL2Ap5HfkjLnmxfKcPWpWe/c+5XxCuetEenqmNFf1FH/ftXPCtFG5/TDobjsjz6sSNL0Sr8Z9g==` | `79ec86f82856005b1c887905cfccfcfbec3821ca61c7fd5a952faa5f778f791c` |

Schrift: `@fontsource/inter@5.3.2` (npm integrity `sha512-I+pXQo1WKffhFiryhbijhnUhoTYAy5WXaAXrRWe7VzMFEKUyQEnSrbNB3IogsYpw1rD0RUNm5SzrV5CCuBMQ7w==`), Lizenz SIL OFL 1.1 (`fonts/LICENSE-Inter.txt`).

| Datei | SHA-256 |
|---|---|
| `fonts/inter-latin-300-normal.woff2` | `be0276550393a72b94d673505567dceba801511d5e1ca5a87793190dc5d5a6ca` |
| `fonts/inter-latin-400-normal.woff2` | `8909904ab6c872eb994093482a88a28eca2cd95912d7b6fecd72103b0dc07edc` |
| `fonts/inter-latin-500-normal.woff2` | `f3779f1efccc4bdcdf9c0a02ab95bf6bd092ed09c48c08cedc725889edd1d19f` |
| `fonts/inter-latin-600-normal.woff2` | `f9a06e79cd3a2a20951c0f0e28f66dd0e6d3fda73911d640a2125c8fcb78f21a` |
| `fonts/inter-latin-700-normal.woff2` | `6f56409fd3d64bb85f7d070bce20749db2d66b6d63cec586cc22d1c761be2491` |

## Prüfen oder aktualisieren
```bash
npm pack @supabase/supabase-js@2.117.2   # zeigt integrity, muss mit der Tabelle übereinstimmen
tar xzf supabase-supabase-js-2.117.2.tgz && sha256sum package/dist/umd/supabase.js vendor/supabase-2.117.2.js
```
Neue Version: Datei ersetzen (Name mit Versionsnummer), `index.html` und `js/files.js` anpassen,
Tabelle aktualisieren, `CACHE` in `sw.js` erhöhen.
