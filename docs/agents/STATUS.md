# Unde am rămas: 2026-12-31

Ramura `feat/asociatie-sheet` nu e în `main`. Merge facem după ce se termină testul pe copia
asociației.

## Ce e pe ramură
- **D-028:** golurile de rânduri goale și capătul tabelului confirmat (`npm run table:confirm`).
  Fiecare rulare raportează rândurile cu date din afara tabelului (`rows_outside_table`).
- **D-029:** cele 6 coloane de act de identitate sunt aruncate la citire.
- **D-030:** celulele cu formule se citesc goale (citirile `FORMULA` înainte și după valori).
- **D-031:** maparea coloanelor, salvată per Tab (`npm run mapping:save -- mappings/asociatie.json`).
- Fixture-ul anonimizat, `docs/SHEET.md` și testele: 170 trec, iar lint-ul și build-ul trec.
- Baza de dev `sheets_sync` are migrările 0001–0009 aplicate.
- `.env`: `GOOGLE_SHEET_ID` e copia asociației, nu Sheet-ul de test.

## Copia asociației (Tab-ul „Răspunsuri la formular 1”)
Rulările se pornesc cu `npm run sync:sheet -- "Răspunsuri la formular 1"`. Între paranteze sunt
numerele din `sync_runs`.

| Pas | Ce | Stare |
|---|---|---|
| — | `table:confirm` cu 0 goluri: un gol, pe rândurile 32–76; tabelul se termină la rândul 31 | făcut |
| — | `mapping:save`: 9 coloane | făcut |
| — | Rularea 1 (run 7): coloana P, protecția cu avertisment, 30 de id-uri pe rândurile 2–31; 0 scurgeri D-029 sau de formule din 260 de valori verificate | făcut, corect |
| — | Rularea 2 (run 8), fără modificări: nimic nou; `rows_outside_table` pentru rândurile 77–93 (17) | făcut, corect |
| 1 | Sortarea A2:P31 după D (Nume), Z→A. Înainte de rulare: 30/30 id-uri lângă aceleași persoane. Rularea 3 (run 9): 0 id-uri noi, 0 conflicte, 0 scurgeri | făcut, verificat |
| 2 | **Următorul pas.** Șterge 2 rânduri întregi dintre 2 și 31 (clic dreapta pe numărul rândului → „Șterge rândul”), apoi rularea 4. Mă aștept la 2 ștergeri în așteptare, 28 de înregistrări active și tot un singur gol. **Ștergerea nu e făcută:** la ultima verificare Sheet-ul avea tot 30 de rânduri cu id. **Rularea 4 nu e făcută:** ultima rulare e run 9. | de făcut |
| 3 | Copiază un rând întreg din tabel, cu tot cu id, pe rândul imediat de sub tabel, apoi rulare. Mă aștept ca copia să primească id nou (`duplicate_row_id_replaced`) și golul să rămână unul singur. | de făcut |
| 4 | Golește un id din coloana P, apoi rulare. Mă aștept la conflictul `row_id_cleared`. | de făcut |
| 5 | Undo la ștergerea de la pasul 2, apoi rulare. Mă aștept ca ștergerile în așteptare să se anuleze (D-026). | de făcut |

Opțional, după pasul 5: lasă un rând gol în mijlocul tabelului, apoi rulează. Mă aștept ca Tab-ul să
se oprească cu `gaps_changed`.

După fiecare rulare verific două lucruri: că nu există scurgeri (valori D-029 sau rezultate de
formule în MySQL) și că id-urile din baza de date sunt aceleași cu cele din Sheet.

După test:
- trec rezultatul în `CONTRACTS.md`, la dovezi;
- șterg acest fișier;
- merge în `main` și push, numai cu acordul tău.

## Întrebări deschise
- **Q-022:** rândurile 77–93, de sub tabel, sunt membri reali sau resturi? Le pui tu la interviu.
- **Q-011:** organizația, cu răspuns parțial (asociația, copia anonimizată; acordul și interviurile sunt în curs).
- **Q-020:** ce coloane are voie aplicația să copieze în MySQL. Răspuns parțial prin D-029; restul ține de acordul asociației.
- **Q-021:** culorile din Sheet.
- **Q-019:** ștergerile în masă. Răspuns parțial prin D-028 (o schimbare în goluri oprește Tab-ul).
- **Q-018:** valorile cu tip.
- **Q-015:** normalizările.
- **Q-013:** formularele și validările.
- **Q-014:** rapoartele.
- **Q-009:** rolurile.
- **Q-008:** lansarea.
- **Q-010:** stilul vizual.
- **Q-007:** screenshot-urile.
- **Amânat:** împărțirea `DECISIONS.md` și `OPEN-QUESTIONS.md`, care depășesc limita de linii (lint-ul doar avertizează).
