const cardType = "kts-tomorrow-card";

function collectionDate(timeZone, daysAhead) {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric",
    month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name) => Number(local.find(({ type }) => type === name).value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day") + daysAhead))
    .toISOString().slice(0, 10);
}

class KtsTomorrowCard extends HTMLElement {
  static getStubConfig() {
    return { entities: [], days_ahead: 1 };
  }

  static getConfigForm() {
    return {
      schema: [{
        name: "entities",
        required: true,
        selector: { entity: { multiple: true, filter: [{ domain: "sensor",
          integration: "kts_ekologie", device_class: "date" }] } },
      }, {
        name: "days_ahead",
        selector: { number: { min: 0, max: 30, step: 1, mode: "box" } },
      }],
      computeLabel: ({ name }) => name === "days_ahead"
        ? "Předstih ve dnech" : "Senzory příštího svozu",
    };
  }

  setConfig(config) {
    const daysAhead = config.days_ahead ?? 1;
    if (!Number.isInteger(daysAhead) || daysAhead < 0 || daysAhead > 30) {
      throw new Error("Předstih musí být celé číslo od 0 do 30 dnů.");
    }
    this.config = { ...config, days_ahead: daysAhead };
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
    const daysAhead = this.config.days_ahead;
    const when = daysAhead === 0 ? "Dnes" : daysAhead === 1 ? "Zítra"
      : daysAhead <= 4 ? `Za ${daysAhead} dny` : `Za ${daysAhead} dnů`;
    title.textContent = `${when} se sváží`;
    this.content.append(title);

    const states = entities.map((id) => this.homeAssistant.states[id]);
    const date = collectionDate(this.homeAssistant.config.time_zone, daysAhead);
    const matches = states.filter((state) => state?.state === date);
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
    } else if (!matches.length) message = "Na tento den není plánovaný svoz.";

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
    name: "Svoz odpadu",
    description: "Vypíše plánovaný svoz podle vybraných senzorů KTS a nastaveného předstihu.",
    preview: true,
  });
}
