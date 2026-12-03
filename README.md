# MGM Faenza

Sito del club MGM Faenza con autenticazione Supabase, area soci e console admin.

## Avvio

```bash
pnpm install
pnpm dev
```

La build statica Vite si genera con `pnpm build`.

## Funzioni

- I soci possono gestire profilo, armate, giornate e adesioni.
- La console admin mostra richieste reali, profili soci e giornate registrate.
- I permessi della console dipendono dal ruolo e dalle capability presenti in `public.staff`; il controllo viene applicato anche da Supabase RLS e dalle funzioni RPC protette.
- Il link admin compare solo dopo l’accesso di un utente autorizzato. La rotta `#admin` verifica comunque i permessi lato database.
- Le richieste inviate dal modulo vengono salvate in `public.requests`; il trigger associato le inserisce nella coda `public.email_outbox`.
- `#glory` apre Path to Glory su sito e app: mappa responsive con i luoghi, i nomi dei soci che li hanno scelti e il diario personale. Una vittoria segnata come Path to Glory permette di scegliere una sola tappa successiva, collegata a quella precedente. Il profilo mostra tutte le tappe e lo stato di ciascuna.

## Migrazioni Supabase

Le migrazioni si trovano in `supabase/migrations`. `202611200002_live_admin_console.sql` abilita l’invio delle richieste, l’elenco/approvazione dei profili, la gestione dei permessi staff e gli aggiornamenti di stato delle richieste. `202611280001_path_to_glory_map.sql` aggiunge i luoghi, le connessioni e le scelte; la funzione SQL valida vittoria, unicità, livello e collegamento anche se il client viene aggirato. `202611280002_glory_claim_members_only.sql` limita la scelta ai soci. Applica le migrazioni al progetto MGM prima di distribuire il client aggiornato.

## Profili Age of Sigmar

La sezione eroi presenta quattro illustrazioni originali ispirate a Skaven, Kharadron, Seraphon e Sylvaneth. I valori di movimento, salute, save e controllo sono inventati per MGM e non sono warscroll ufficiali.

## App mobile installabile

Il pulsante “Installa MGM” usa il prompt nativo quando disponibile e le istruzioni di installazione per Safari/iOS o browser senza prompt. Il manifest apre `/?app=1#home` in modalità standalone; la modalità viene riconosciuta anche da `display-mode` e `navigator.standalone`. Anteprima: `/?app=1#home`.

La home app mostra l’atlante fantasy esistente con Cappuccini e Franchi, popup delle prossime due giornate per sede e le prossime partite. Menu: Mappa, Giornate, Crea giornata, Armate, Profilo. Il pulsante centrale è più grande e in ottone. I filtri, le adesioni e i moduli usano Supabase e rispettano i permessi esistenti. Le date dell’app usano Europe/Rome.

Il service worker conserva la shell, i bundle generati, i font locali e la mappa. I dati Supabase e le operazioni di scrittura richiedono connessione; non vengono simulati salvataggi offline. Le modifiche si aggiornano dalla rete e il nuovo service worker si attiva alla chiusura delle vecchie finestre.

`pnpm build` esegue Vite e genera l’elenco precache con `scripts/finalize-pwa.mjs`. `mobile-preview.html` è una pagina senza indicizzazione per la verifica del viewport 390 × 844.

### Al tavolo
Da una giornata, dal profilo o dal warscroll di un eroe si apre il segnapunti:
i punti si registrano per round, con punti comando facoltativi e un promemoria
per le abilità dell’eroe da usare una volta per battaglia. La bozza è salvata
per account nello stesso browser, non sincronizzata fra dispositivi.
**Termina partita** apre il referto esistente, già compilato con i punteggi;
non pubblica nulla finché il socio non salva il referto.
