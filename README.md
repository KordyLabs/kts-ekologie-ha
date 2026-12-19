# KTS Ekologie pro Home Assistant

Zjisti, co se dnes sváží a kdy máš přichystat další odpad. Integrace vytvoří
kalendář svozů pro vybranou oblast KTS a senzory s nejbližším termínem podle
druhu odpadu. Součástí je karta na dashboard a volitelný blueprint pro mobilní
upozornění.

Vyžaduje **Home Assistant 2026.11 nebo novější**. Používá veřejné
[API KTS](https://svozodpadu.eu/api/openapi) bez tokenu a rozpis obnovuje
každých 12 hodin. Svozové termíny jsou celodenní v českém místním čase.

<!-- ha-marketplace:exclude-start -->

## Instalace

[![Otevřít KTS Ekologie v Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=KordyLabs&repository=kts-ekologie-ha&category=integration)

Tlačítko otevře repozitář v Marketplace na tvé instanci. Pokud ho ještě nemáš
přidaný, potvrď přidání vlastního repozitáře a vyber **Nainstalovat**.

Při ruční instalaci zkopíruj adresář `custom_components/kts_ekologie` z vydání
do konfiguračního adresáře Home Assistantu pod `custom_components/`.

<!-- ha-marketplace:exclude-end -->

## Nastavení svozové oblasti

Po instalaci restartuj Home Assistant. V **Nastavení → Zařízení a služby →
Přidat integraci** vyber **KTS Ekologie** a zvol svozovou oblast. Pro další
oblast přidej další položku integrace. Při aktualizaci ze starší verze zůstane
oblast zachovaná a dříve uložený token se odstraní.

## Karta Plán svozu odpadu

1. V uživatelském profilu zapni **Pokročilý režim**.
2. V **Nastavení → Dashboardy → Zdroje** přidej
   `/kts_ekologie/collection-plan-card.js` jako **JavaScript Module** a obnov stránku.
3. Na dashboardu vyber **Přidat kartu → Plán svozu odpadu**. Nastav kalendář,
   vzhled a předstih zvýraznění.

Předstih **2 dny** zvýrazní dnešní, zítřejší a pozítřejší svozy. Za tímto
obdobím karta zobrazí až tři další termíny. Pokud se v jeden den sváží víc
druhů odpadu, uvidíš je společně.

### Dnes na očích

Dnešní svozy mají největší prostor. Když dnes žádný svoz není, karta zvýrazní
nejbližší termín.

![Dnes na očích: zvýrazněný dnešní svoz plastu a papíru, pod ním další termíny](docs/images/card-focus.svg)

### Časová osa

Svozy jsou seskupené podle data a seřazené od nejbližšího termínu.

![Časová osa: dnešní a další svozy na svislé ose](docs/images/card-timeline.svg)

### Kompaktní seznam

Datum a druhy odpadu jsou v úsporných řádcích, které zaberou méně místa
na dashboardu.

![Kompaktní seznam: tři termíny s druhy odpadu v sousedním sloupci](docs/images/card-compact.svg)

Obrázky používají ukázkové termíny.

## Mobilní upozornění

Zkopíruj [blueprint upozornění](blueprints/collection-reminder.yaml) do
`blueprints/automation/kts_ekologie/` v konfiguraci HA. Po načtení blueprintu
z něj vytvoř automatizaci, vyber kalendář, čas a předstih. Výchozí nastavení
posílá oznámení v **18:00 den před svozem**. Jako akci vyber notifikaci pro
svůj telefon a do zprávy vlož `{{ waste_message }}`.

Za jeden den dostaneš jednu zprávu se všemi druhy odpadu. Když se v cílový den
nic nesváží, žádná zpráva nepřijde. Nastavení upozornění je nezávislé na
předstihu karty. Při aktualizaci už používaného blueprintu ponech původní
název souboru v HA, aby se na něj stávající automatizace dál odkazovala.

## Podpora

Chybu nahlas v [GitHub Issues](https://github.com/KordyLabs/kts-ekologie-ha/issues).
Uveď svozovou oblast, verzi Home Assistantu a očekávaný a zobrazený termín.

## English

Community integration for the KTS Ekologie waste collection service in the Czech Republic.
Requires Home Assistant 2026.11 or newer. After installation, restart Home Assistant,
add **KTS Ekologie** under **Settings → Devices & services**, and select a collection
area. No API token is required.

The integration provides a read-only calendar, date sensors, a dashboard card with
three layouts, and an optional mobile reminder blueprint. Register
`/kts_ekologie/collection-plan-card.js` as a JavaScript module under
**Settings → Dashboards → Resources**, then add **Plán svozu odpadu** to a dashboard.
