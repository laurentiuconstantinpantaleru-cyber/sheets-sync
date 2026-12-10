# Unde am rămas: 2026-12-10

Ramura `fix/google-auth-jwt` nu e încă în `main`. Facem merge abia după ce se termină testul manual.

## Ce e pe ramură
- `src/google/client.ts` se autentifică cu `auth.JWT` în loc de `GoogleAuth({ keyFile })`. Avertismentul de depreciere a dispărut, iar autentificarea a funcționat pe API-ul real.
- Ledger:
  - Q-018 e întrebare nouă: valorile cu tip din Sheet.
  - În `CONTRACTS.md`, la contractul Google, am adăugat dovezile de până acum.
- Baza de dev `sheets_sync` are migrările 0001–0007 aplicate.

## Testul manual pe Sheet-ul de test (Tab-urile Membri și Evenimente)
Comanda e `npm run sync:sheet -- Membri Evenimente`. Numerele din `sync_runs` sunt între paranteze.

| Pas | Ce | Stare |
|---|---|---|
| 3 | Rularea 1 creează coloana „ID sync (nu modificați)”, protecția cu avertisment și id-urile (9 în Membri, 6 în Evenimente) (run 3) | făcut, corect |
| 4 | Rularea 2, fără modificări: nimic nou (run 4) | făcut, corect |
| 5 | Membri sortat după Nume, apoi rularea 3: id-urile au rămas la rândurile lor, fără conflicte (run 5). În Sheet ordinea e A→Z, nu Z→A, dar pentru test nu contează. | făcut, corect |
| 6 | **Următorul pas.** În Membri, șterge rândurile întregi „Test Membru 4” și „Test Membru 7”, apoi rularea 4. Așteptat: 2 ștergeri în așteptare. | de făcut |
| 7 | Copiază un rând întreg, cu tot cu id, apoi rulare. Așteptat: copia primește id nou, cu `duplicate_row_id_replaced` în jurnal. | de făcut |
| 8 | Golește un id din coloana G, apoi rulare. Așteptat: conflict `row_id_cleared`. | de făcut |
| 9 | Undo la ștergerea de la pasul 6, apoi rulare. Așteptat: ștergerile în așteptare se anulează (D-026). | de făcut |
| 10 | Valorile se salvează exact cum se văd în Sheet | verificat la rularea 1 |

Opțional, după pasul 9: schimbă formatul afișat al unei coloane de date, apoi rulează. Dacă hash-ul fiecărui rând se schimbă, adaug o întrebare nouă în ledger.

După test:
- trec rezultatul în `CONTRACTS.md`, la dovezi;
- șterg acest fișier;
- merge în `main` și push, numai cu acordul tău.

## Întrebări deschise
- Q-018: valorile cu tip din Sheet (telefoane fără 0, date în formate diferite, TRUE/FALSE). Apare din acest test.
- Q-011: organizația, Sheet-ul și Tab-urile reale (`investigating`).
- Q-009: rolurile, răspuns parțial (D-018).
- Q-007: screenshot-uri.
- Q-008: cine folosește aplicația și cum se lansează.
- Q-010: stilul vizual.
- Q-013: formularele și validările.
- Q-014: rapoartele.
- Q-015: normalizările.
- Amânat: împărțirea `DECISIONS.md`, care depășește limita de linii (lint-ul doar avertizează).
