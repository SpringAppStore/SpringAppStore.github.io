# Spring App Store

Sito per GitHub Pages con **Spring ID**, **dashboard sviluppatori**, **coda di approvazione** e **deploy con GitHub Actions**.

## Struttura degli indirizzi
- `/` sceglie la lingua da solo (lingua del browser, o l'ultima scelta) e porta a `/us/` oppure `/it/`.
- Ogni lingua ha le sue pagine: `/it/index.html`, `/it/app.html?id=...`, `/it/signin.html`, `/it/developers.html`, `/it/admin.html`.
- La ricerca ha una pagina propria: `/it/search.html?q=termine` (su GitHub Pages funziona anche `/it/search?q=termine`).
- I link diretti ai file non dipendono dalla lingua: `/apps/<app>/<file>.sapp`.
- **Lingue disponibili (39 cartelle):** `us uk au ca` (inglese), `fr cf` (francese), `de`, `it`, `es mx` (spagnolo), `pt br` (portoghese), `nl da fi sv no pl cs sk hu ro hr el tr ru ua he ar th vi id my jp kr cat`, `cn` (cinese semplificato), `tw hk` (cinese tradizionale). Ebraico e arabo sono da destra a sinistra.
- **Cosa è tradotto:** inglese e italiano sono completi (anche dashboard sviluppatori, revisione e guida). Le altre lingue traducono tutto lo store, la scheda app, la ricerca e il login; dashboard, revisione e guida restano in inglese (ricadono sull'inglese).
- **Aggiungere o completare una lingua:** in `js/i18n.js` aggiungi una riga a `LANGS` (il quinto campo serve per le varianti regionali che riusano un dizionario), crea `js/lang/<nome>.js` copiando uno esistente (una riga per stringa, nell'ordine di `CORE`), poi lancia `python3 scripts/gen_langs.py`. Per tradurre anche dashboard e revisione, aggiungi le chiavi `dv.*`, `ad.*`, `gd.*` come in `I18N.it`.
- Le pagine sono scritte in `templates/`: dopo ogni modifica lancia `python3 scripts/gen_langs.py` (l'Action lo fa comunque a ogni deploy).

## Come funziona
1. Lo sviluppatore crea uno Spring ID e invia un `.sapp` dalla dashboard → stato **Pending**.
2. Tu (revisore) apri `admin.html`, scarichi il file per provarlo e premi **Approve** (o **Reject** con motivo).
3. L'Action `Deploy Spring App Store` scarica le app approvate, ricostruisce il sito e lo pubblica su Pages.
   Solo le app approvate finiscono nel sito: i file in attesa restano in uno storage privato.
4. Il link diretto (`.../apps/<app>/<file>.sapp`) compare nella dashboard dello sviluppatore.

Senza configurazione il sito gira in **modalità demo** (account e invii salvati solo nel browser):
revisore `admin@spring.test` / `admin1234`, sviluppatore `dev@spring.test` / `dev12345`.

## Attivare lo Spring ID reale (Supabase, gratuito)
1. Crea un progetto su https://supabase.com.
2. SQL Editor → incolla ed esegui `supabase/schema.sql`.
3. Authentication → URL Configuration: imposta *Site URL* sull'indirizzo del sito (`https://<utente>.github.io/<repo>/`) e aggiungi `.../signin.html` tra i *Redirect URLs*.
4. In `config.js` inserisci `supabaseUrl` e `supabaseAnonKey` (Project Settings → API, chiave **anon**: è pubblica).
5. Crea il tuo Spring ID dal sito, poi in SQL Editor:
   `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'TUA@EMAIL');`

## Attivare GitHub Pages + Actions
1. Carica il contenuto di questa cartella nella radice del repository (branch `main`).
2. Settings → Pages → **Source: GitHub Actions**.
3. Settings → Secrets and variables → Actions → aggiungi:
   - `SUPABASE_URL` (stesso URL di `config.js`)
   - `SUPABASE_SERVICE_KEY` (chiave **service_role**: segreta, mai in `config.js`)
4. Il workflow parte a ogni push, ogni 15 minuti e a richiesta. In `admin.html` puoi salvare un token GitHub
   (fine-grained, *Actions: Read and write*) per avviare il deploy subito dopo ogni approvazione.
   Opzionale: un Database Webhook di Supabase può chiamare `repository_dispatch` (`app-approved`).

## Note
- I font sono quelli dello stile originale (Lucida Grande / Lucida Sans Unicode / Helvetica / Arial): negli zip non c'erano file di font.
- Il catalogo parte vuoto: nello store compaiono solo le app inviate dai developer e approvate da te.
- Un'app modificata dallo sviluppatore torna **Pending**, ma la versione già approvata resta online finché non approvi la nuova.
