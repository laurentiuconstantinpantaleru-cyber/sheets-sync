# P53 · Sincronizare bidirecțională cu Google Sheets pentru o organizație

Categoria E · Integrări & fișiere · Dificultate ★★★★★ · Efort estimat ~44h · Runda 2 · 1 student

Pe scurt: aplicație cu bază de date proprie pentru o organizație reală care își ține azi datele într-un Google Sheet (membri, inventar, comenzi, înscrieri), cu sincronizare în ambele sensuri: oamenii continuă să editeze sheet-ul, aplicația oferă formulare, validări, roluri și rapoarte, iar conflictele sunt detectate și rezolvate explicit.

## 🧑 Input uman obligatoriu
O organizație reală care trăiește într-un Google Sheet (un ONG, un club, o asociație, o mică firmă, un departament). Obții acces la sheet-ul lor real (copie cu date anonimizate dacă e nevoie, dar cu structura și volumul reale) și vorbești cu 2 dintre cei care îl editează: ce reguli nescrise are sheet-ul, ce se strică, cine schimbă coloane. Sincronizarea rulează pe sheet-ul lor (sau pe copia lui) minim 10 zile, cu editări reale. INTERVIEW.md + SHEET.md.

## Context real
Sheet-ul e sursa de adevăr pentru 6 oameni și are 14 taburi, formule stricate și o coloană "Status" cu 9 valori diferite pentru "plătit". Nimeni nu vrea să renunțe la el, dar toată lumea vrea validări, un formular și un raport care să nu se strice când cineva mută o coloană.

## Cerințe funcționale (must)
- Conectare la sheet prin Google Sheets API (OAuth sau service account), selectarea taburilor și a intervalelor; detectarea antetului și maparea coloanelor la modelul aplicației, salvată.
- Import inițial cu raport de calitate (valori invalide, duplicate, rânduri goale) și normalizare propusă (cele 9 variante de "plătit" → una), cu confirmare.
- Sincronizare bidirecțională programată (și la cerere): schimbările din sheet ajung în DB, schimbările din aplicație ajung în sheet, cu jurnal de schimbări per rând și per celulă.
- Detecția conflictelor (aceeași celulă modificată în ambele părți între două sincronizări) și rezolvare configurabilă: sheet-ul câștigă / aplicația câștigă / întreabă un om, cu coadă de conflicte în UI.
- Aplicația: formulare cu validări (ce sheet-ul nu poate), roluri (cine vede / editează ce), rapoarte și grafice, căutare; sheet-ul primește doar câmpurile mapate, cu validările aplicației vizibile ca note.
- Schema drift: cineva redenumește, mută, șterge sau adaugă o coloană în sheet; aplicația detectează, oprește sincronizarea afectată, propune remaparea și nu pierde date.
- Istoric și rollback: orice sincronizare poate fi anulată (rândurile afectate revin), cu jurnal.
- Roluri: editor de sheet (fără cont în aplicație), utilizator, administrator de sincronizare, admin.

## Cerințe tehnice specifice
- Identitatea rândurilor e stabilă (coloană de id generată de aplicație și păstrată în sheet sau cheie naturală declarată), nu numărul rândului; testat cu sortări și ștergeri în sheet.
- Sincronizarea e idempotentă și rezistentă la rate limit-urile API-ului (batch-uri, backoff); un eșec la mijloc nu lasă starea pe jumătate (test).
- Detecția schimbărilor folosește snapshot-uri cu hash per rând și per celulă; testată pe fixtures cu modificări simultane.
- Nimic nu se scrie în sheet fără ca aplicația să poată demonstra din ce stare a plecat (versiune de snapshot).

## 🌀 Twist: cineva a sortat sheet-ul și a șters două rânduri
Sheet-ul nu are id-uri, oamenii sortează, șterg rânduri, copiază peste, redenumesc coloane și scriu "da" în loc de TRUE. Sincronizarea trebuie să supraviețuiască la: sortare completă a tabului (rândurile își schimbă numărul, nu identitatea), ștergere a două rânduri (e ștergere sau greșeală? regulă și confirmare), editare a aceleiași celule în ambele părți (conflict real, nu suprascriere silențioasă), coloană redenumită (remapare, nu pierdere), tipuri inconsistente (data scrisă în 4 formate). Fiecare caz are un test pe fixtures, o decizie explicită și un jurnal care explică ce s-a întâmplat cu fiecare celulă.

## Variabilele tale
- Organizația, sheet-ul real și taburile sincronizate.
- Regula de identitate a rândurilor și politica de rezolvare a conflictelor.
- Normalizările acceptate de organizație.

## ✅ Definition of Done
- Sincronizarea a rulat minim 10 zile pe sheet-ul real (sau copia lui) cu editări reale în ambele părți (SHEET.md cu jurnalul).
- Sortarea, ștergerea, conflictul și redenumirea de coloană au teste pe fixtures (minim 8).
- Un eșec la mijlocul sincronizării nu lasă starea inconsistentă (test).
- Rollback-ul unei sincronizări restaurează rândurile corect (test).
- Cei 2 editori de sheet au continuat să lucreze ca înainte; feedback-ul e în INTERVIEW.md.

## La susținere te întrebăm
- Cineva sortează tabul după nume și șterge rândul 12: cum știi ce rând a dispărut?
- Celula "Status" a fost modificată în sheet în "plătit" și în aplicație în "anulat" între două sincronizări: ce faci?
- Ce se întâmplă dacă API-ul Google îți dă 429 la mijlocul unei scrieri de 500 de rânduri?
