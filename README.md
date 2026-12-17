# KTS Ekologie pro Home Assistant

Vývojová verze 0.1.0 pro ověření v Home Assistantu 2026.11+. Integrace používá
pouze čtecí JSON API KTS. Přidává kalendář celodenních svozů a senzory příštího
termínu podle druhu odpadu. Plán se obnovuje po 12 hodinách a pokrývá 31 dnů
zpětně a 366 dnů dopředu. Pro ověření nastav časové pásmo HA na Europe/Prague.

## Instalace do testovací instance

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

Před veřejným vydáním potvrdit způsob vydávání tokenů a nahradit dokumentační URL
v manifestu odkazem na veřejné repo. Potom ověřit CI a instalaci přes Marketplace.

## Karta na dashboard

Po přidání oblasti otevři dashboard, zvol **Upravit → Přidat kartu → Ručně**
a vlož obsah souboru `dashboard-example.yaml`. Nahraď ukázková ID skutečnými
ID kalendáře a senzorů v detailu integrace. Karta používá vestavěné prvky HA.
