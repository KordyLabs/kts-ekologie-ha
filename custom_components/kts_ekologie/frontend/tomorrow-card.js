const cardType = "kts-tomorrow-card";

function tomorrowInTimeZone(timeZone) {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric",
    month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name) => Number(local.find(({ type }) => type === name).value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day") + 1))
    .toISOString().slice(0, 10);
}

class KtsTomorrowCard extends HTMLElement {
  static getStubConfig() {
    return { entities: [] };
  }

  static getConfigForm() {
    return {
      schema: [{
        name: "entities",
        required: true,
        selector: { entity: { multiple: true, filter: [{ domain: "sensor",
          integration: "kts_ekologie", device_class: "date" }] } },
      }],
      computeLabel: () => "Senzory příštího svozu",
    };
  }

  setConfig(config) {
    this.config = config;
    this.render();
  }

  set hass(hass) {
    this.homeAssistant = hass;
    this.render();
  }

  getCardSize() {
    return 2;
  }

  render() {
    if (!this.config || !this.homeAssistant) return;
    if (!this.content) {
      const card = document.createElement("ha-card");
      this.content = document.createElement("div");
      this.content.style.padding = "16px";
      card.append(this.content);
      this.append(card);
    }

    const entities = this.config.entities ?? [];
    this.content.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = "Zítra se sváží";
    this.content.append(title);

    const states = entities.map((id) => this.homeAssistant.states[id]);
    const tomorrow = tomorrowInTimeZone(this.homeAssistant.config.time_zone);
    const matches = states.filter((state) => state?.state === tomorrow);
    if (matches.length) {
      const list = document.createElement("ul");
      for (const state of matches) {
        const item = document.createElement("li");
        item.textContent = state.attributes.friendly_name ?? state.entity_id;
        list.append(item);
      }
      this.content.append(list);
    }

    let message;
    if (!entities.length) message = "Vyber senzory příštího svozu.";
    else if (states.some((state) => !state || ["unknown", "unavailable"].includes(state.state))) {
      message = "Některé termíny nejsou dostupné.";
    } else if (!matches.length) message = "Zítra není plánovaný svoz.";

    if (message) {
      const detail = document.createElement("div");
      detail.textContent = message;
      this.content.append(detail);
    }
  }
}

if (!customElements.get(cardType)) {
  customElements.define(cardType, KtsTomorrowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: cardType,
    name: "KTS Ekologie – zítřejší svoz",
    description: "Vypíše všechny zítřejší svozy podle vybraných senzorů KTS.",
    preview: true,
  });
}
