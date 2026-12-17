# KTS Ekologie pro Home Assistant

Komunitní integrace v Home Assistantu 2026.11+. Integrace používá
pouze čtecí JSON API KTS. Přidává kalendář celodenních svozů a senzory příštího
termínu podle druhu odpadu. Plán se obnovuje po 12 hodinách a pokrývá 31 dnů
zpětně a 366 dnů dopředu. Pro ověření nastav časové pásmo HA na Europe/Prague.

## Instalace přes Marketplace

Po zveřejnění repozitáře otevři [My Home Assistant](https://my.home-assistant.io/redirect/marketplace_repository/?owner=KordyLabs&repository=kts-ekologie-ha&category=integration), přidej vlastní repozitář a nainstaluj integraci. Po restartu přidej **KTS Ekologie** v nastavení zařízení a služeb.

Přístupový token vydává KTS Ekologie. Integrace ho ukládá v konfiguraci HA a posílá v autorizační hlavičce pouze na svozodpadu.eu. Token nevkládej do hlášení chyb.

## Ruční instalace

1. Rozbal ZIP nebo zkopíruj adresář `custom_components/kts_ekologie` do
   `<aktivní konfigurace HA>/custom_components/kts_ekologie`.
2. Restartuj testovací HA. V **Nastavení → Zařízení a služby → Přidat integraci**
   vyber **KTS Ekologie**.
3. Vlož přístupový token od KTS a vyber oblast. Token zadávej jen v nastavení HA.

## Co ověřit

- Přidej Holasice a druhou oblast, zkontroluj názvy a termíny proti aplikaci KTS.
- Ověř celý den bez hodin, dva svozy ve stejný den a datum v senzoru každého druhu.
- Zkus upozornění večer před svozem pomocí spouštěče kalendáře.
- Zkus znovu přidat stejnou oblast, restart, výpadek sítě a opětovné přihlášení po 401.
- Pro odinstalaci odeber položku integrace, smaž její složku a restartuj testovací HA.

## Karta na dashboard

Pro výběr karty přímo v editoru přidej jednou zdroj
`/kts_ekologie/tomorrow-card.js` typu **JavaScript Module** v **Nastavení →
Dashboardy → Zdroje** (vyžaduje pokročilý režim uživatelského profilu).
Po obnovení stránky vyber v nabídce karet **Plán svozu odpadu**
a vyber kalendář své oblasti a předstih v editoru karty (0 = dnes, 1 = zítra, 2 = pozítří).

Pro samotný oznam použij [kartu Zítra se sváží](dashboards/tomorrow-collection.yaml).
Vlož ji jako ruční kartu a v bloku `sensors` uprav ID a názvy podle své oblasti.
Karta vypíše všechny zítřejší svozy podle dostupných senzorů.

Po přidání oblasti otevři dashboard, zvol **Upravit → Přidat kartu → Ručně**
a vlož obsah souboru `dashboard-example.yaml`. Nahraď ukázková ID skutečnými
ID kalendáře a senzorů v detailu integrace. Karta používá vestavěné prvky HA.

## Mobilní upozornění na zítřejší svoz

Blueprint `blueprints/tomorrow-collection.yaml` patří pod
`blueprints/automation/kts_ekologie/` v konfiguraci HA. Po načtení blueprintu
z něj vytvoř automatizaci, vyber kalendář oblasti, čas (výchozí je 18:00)
a předstih ve dnech (výchozí je 1 den).
Jako akci vyber notifikaci pro svůj telefon a do pole zprávy vlož
`{{ waste_message }}`. Automatizace pošle jednu zprávu, pokud kalendář obsahuje
alespoň jeden svoz v cílový den. Používá místní čas HA.

## English

Community integration for the KTS Ekologie waste collection service in the Czech Republic.
Requires Home Assistant 2026.11+ and a token issued by KTS. Install from Marketplace,
restart HA, then add **KTS Ekologie**, enter the token and select a collection area.
The integration provides a read-only calendar and next-collection date sensors.
