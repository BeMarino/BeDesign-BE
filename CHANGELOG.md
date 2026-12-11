## 3.6.25
- Stampa di una singola etichetta dal dettaglio dell’ordine.

## 3.6.24
- Modifica manuale dello stato di stampa di ogni etichetta.

## 3.6.23
- Anteprima immagini per le notifiche dei nuovi ordini.

## 3.6.22
- Credenziale Firebase nella configurazione privata dell'add-on.

## 3.6.21
- Invio push Firebase per creazione ed eliminazione degli ordini.

## 3.6.20
- Notifiche in app per creazione ed eliminazione ordini, con dettaglio espandibile.

## 3.6.19
- Registra la data di aggiunta delle etichette e l’accettazione della stampa da parte di CUPS.

## 3.6.18
- Totale del valore degli ordini anche nelle schede Completati e Annullati.

## 3.6.17
- Ordini e statistiche usano il prezzo finale di vendita, con rimozione dei campi di incasso e residuo.

## 3.6.16
- Totale di vendita degli ordini attivi.

## 3.6.15
- Modifica di prodotto, bobine, variante, data e provenienza negli ordini esistenti.

## 3.6.14
- Il cambio di stato in blocco supporta selezioni di oltre 100 ordini.

## 3.6.13
- Cambio stato contemporaneo di più ordini.

## 3.6.12
- Le etichette PosteDeliveryBusiness si ingrandiscono quando il quadrante adiacente è libero, conservando proporzioni e spazio per il riepilogo.

## 3.6.11
- Nuovo ordine: schede di peso per bobina con bordi colorati, totale assegnato e campi dell’articolo raggruppati.

## 3.6.10
- Il web permette di creare e selezionare una bobina senza abbandonare la bozza dell’ordine.

## 3.6.9
- Cambio stato direttamente dalla tag dell’ordine.
- Colori delle SKU associati automaticamente dal colore HEX delle bobine, conservando gli ID storici.

## 3.6.8
- Il pannello di stampa si chiude dopo l’invio delle etichette alla stampante.

## 3.6.7
- Barra della giacenza con soglia da 1 kg ed eccedenza evidenziata.
- Ricerca e creazione rapida delle categorie dal prodotto e dialoghi di stampa integrati nel tema.

## 3.6.6
- Finitura dei filamenti e giacenza iniziale per bobina, anche in creazione multipla.

## 3.6.5
- Giacenze delle bobine, ricarica in kg e scalatura dei grammi al salvataggio degli ordini.

## 3.6.4
- Statistiche web: schede KPI con icone e colori, tabelle leggibili con colonne numeriche allineate e confronto tra periodi più chiaro.

## 3.6.3
- Dashboard con 15 grafici, filtri incrociati multiselezione e dati comuni a web e Android.
- Statistiche in fuso Europe/Rome, confronto tra periodi, costi registrati, incassi e ripartizione degli importi tra le righe.
- Colori canonici, SKU generate dal server, alias dopo riclassificazione e SKU storiche conservate negli ordini.
- Ripristino manuale dal browser delle categorie e dei contatori ancora da completare.

## 3.6.0
- EVO-015: categorie amministrabili, ID modello progressivi, date lato server e archiviazione con conservazione dello storico.
- Filtri, ordinamento, riclassificazione multipla e selezione categoria nella creazione rapida web.
- Migrazione con copia dello stato precedente e sincronizzazione incrementale delle categorie.
- Il ripristino manuale dal browser delle categorie e dei contatori resta da completare.

## 3.5.7
- Stampa: ricerca etichette, disposizione visuale, scambio quadranti, opzioni avanzate richiudibili.

## 3.5.6
- PDF etichette: quantità e colori storici per articolo, senza prezzi o marca/materiale. Mantiene il layout Poste Delivery Business.

## 3.5.5
- Riutilizzo dello spazio bianco per Poste Delivery Business e layout analoghi; nomi fuori dal contenuto, riduzione solo se necessaria.

## 3.5.4

- Nomi articoli sotto ogni etichetta nel PDF di stampa, ricavati dall’ordine sul backend. Nessuna modifica agli allegati originali o ai client.

## 3.5.3

- Rotazione foto prodotto di 90° in entrambi i sensi, anche durante creazione ordine. Salvataggio dei pixel ruotati in PNG; originali non sovrascritti.

## 3.5.2
- Creazione prodotto durante la compilazione ordine; modifica ordine esistente e articoli. Codice e provenienza invariati.

## 3.5.1
- EVO-014: ritaglio intelligente attivo, margine sicurezza 3 mm configurabile, rotazione automatica, esclusione ordini conclusi e annullati, nessuno storico CUPS.

## 3.5.0 — EVO-014
- Stampa etichette A4 in quattro quadranti, PDF e invio CUPS.
- Configurazione CUPS amministrativa web; verifica dimensioni etichette necessaria.
- Consultare EVO-014.md per limiti e validazione.

## 3.4.2

- Quarantena reversibile e interfaccia amministrativa; nessuna eliminazione definitiva.

## 3.4.1
- EVO-003: audit amministrativo foto orfane, senza cancellazione; protegge riferimenti correnti e backup, attesa 7 giorni.

## 3.4.0

- EVO-003 prima fase: cache immagini Android su disco, limite 200 MB, eliminazione LRU, pulizia manuale e logout.
- Nessuna cancellazione automatica delle immagini server; offline dati e configurazione limite ancora da implementare.
- Compilazione Flutter e test Android non eseguiti.

## 3.3.7

- EVO-002: endpoint catalogo e filamenti dedicato, utilizzato durante la compilazione ordine.
- SSE e paginazione locale mantenuti. Bootstrap completo ancora necessario.
- Test manuali: aggiornamento catalogo durante compilazione, conservazione bozza, sincronizzazione successiva.

# Changelog

## 3.3.6
- SSE per notifiche di revisione, fallback polling silenzioso.
- Paginazione locale ordini e catalogo (20 per pagina).
- Caricamento iniziale completo ancora necessario.

## 3.3.5
- Bobine visibili nel riepilogo degli articoli.
- Endpoint revisione e verifica leggera web prima della sincronizzazione.

## 3.3.4
- Checkbox Stampato visibile nel riepilogo ordine.
- Sincronizzazione automatica ordini e dashboard ogni 5 secondi.
- Stato ordine indipendente; nessuna migrazione.


## 3.3.3
- Stato unico per ordine; checkbox Stampato per articolo.
- Dashboard e filtri per stato ordine.
- Migrazione conservativa degli stati precedenti. Aggiornare backend e app insieme; backup prima del rilascio.


## 3.3.2
- Aggiornamento catalogo e filamenti durante creazione e modifica ordine.
- Dashboard navigabile con filtri per stato e conteggio ordini.
- Nessuna migrazione database. Test funzionali da validare.

## 3.3.1
- Aggiunta prodotti a ordini esistenti, con quantità, filamento, peso e prezzo.
- Totale aggiornato mantenendo la differenza in euro rispetto al listino e gli importi incassati.
- Nessuna migrazione database. Test dispositivo da eseguire.

## 3.3.0
- EVO-002 (prima fase): API v2 per ordini, prodotti e filamenti, paginazione e filtri lato server.
- Sincronizzazione incrementale web e Android con token di revisione e fallback a snapshot completo.
- API legacy conservate; nessuna migrazione database.
- Compatibile con Android 1.0.33 (build 34); client precedenti ancora supportati.
- Paginazione delle interfacce e sincronizzazione automatica in background rinviate.
- Test unitari locali: 7/7; test HA, MariaDB e Flutter da eseguire.

## 3.2.1
- EVO-012: identificativi ordini per provenienza e nomi etichette di spedizione.

## 3.2.0
- EVO-001: immagini originali su filesystem, migrazione Base64 e deduplicazione.

## 3.1.5
- Allineamento web e Android: icone filamenti, etichette e gestione ordini.
