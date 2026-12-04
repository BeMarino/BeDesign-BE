# EVO-002 fase 2 — rilascio intermedio
SSE revision-only, cookie di sessione, heartbeat e riconnessione; polling di fallback. Paginazione locale 20 elementi. Il caricamento selettivo server e il rendering differenziale restano da completare.
## Test manuali
- SSE tra due dispositivi, riconnessione dopo riavvio e perdita rete.
- Revoca sessione, assenza refresh visibile, modifica durante sincronizzazione.
- 45 ordini/prodotti: 20/20/5, ricerca e filtri, conteggi globali.
- Verificare Cloudflare, scroll, bozze, checkbox, etichette, aggiornamento APK.
