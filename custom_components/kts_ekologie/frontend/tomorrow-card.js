const cardType = "kts-tomorrow-card";
const refreshInterval = 5 * 60 * 1000;

function collectionDate(timeZone, daysAhead) {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric",
    month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name) => Number(local.find(({ type }) => type === name).value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day") + daysAhead))
    .toISOString().slice(0, 10);
}

class KtsTomorrowCard extends HTMLElement {
  static getStubConfig() {
    return { days_ahead: 1 };
  }

  static getConfigForm() {
    return {
      schema: [{
        name: "calendar",
        required: true,
        selector: { entity: { filter: [{ domain: "calendar",
          integration: "kts_ekologie" }] } },
      }, {
        name: "days_ahead",
        selector: { number: { min: 0, max: 30, step: 1, mode: "box" } },
      }],
      computeLabel: ({ name }) => name === "days_ahead"
        ? "Předstih ve dnech" : "Kalendář svozu",
    };
  }

  setConfig(config) {
    const daysAhead = config.days_ahead ?? 1;
    if (!Number.isInteger(daysAhead) || daysAhead < 0 || daysAhead > 30) {
      throw new Error("Předstih musí být celé číslo od 0 do 30 dnů.");
    }
    this.config = { ...config, days_ahead: daysAhead };
    this.refresh();
    this.render();
  }

  set hass(hass) {
    this.homeAssistant = hass;
    this.refresh();
    this.render();
  }

  connectedCallback() {
    this.refresh();
    this.timer = setInterval(() => this.refresh(), refreshInterval);
  }

  disconnectedCallback() {
    clearInterval(this.timer);
  }

  async refresh() {
    const hass = this.homeAssistant;
    const calendar = this.config?.calendar;
    if (!this.isConnected || !hass || !calendar) return;

    const zone = hass.config.time_zone;
    const daysAhead = this.config.days_ahead;
    const start = collectionDate(zone, daysAhead);
    const end = collectionDate(zone, daysAhead + 1);
    const key = `${calendar}|${start}`;
    if (this.schedule?.key === key && Date.now() - this.schedule.requested < refreshInterval) return;

    const schedule = { key, requested: Date.now() };
    this.schedule = schedule;
    this.render();
    try {
      const query = new URLSearchParams({ start: `${start}T00:00:00`, end: `${end}T00:00:00` });
      const events = await hass.callApi("GET", `calendars/${encodeURIComponent(calendar)}?${query}`);
      schedule.names = [...new Set(events.filter((event) => event.start.date === start)
        .map((event) => event.summary))];
    } catch {
      schedule.error = true;
    }
    if (this.schedule === schedule) this.render();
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
    const calendar = this.config.calendar;
    const schedule = this.schedule?.key === `${calendar}|${date}` ? this.schedule : undefined;
    const matches = calendar ? schedule?.names ?? [] : states
      .filter((state) => state?.state === date)
      .map((state) => state.attributes.friendly_name ?? state.entity_id);
    if (matches.length) {
      const list = document.createElement("ul");
      for (const name of matches) {
        const item = document.createElement("li");
        item.textContent = name;
        list.append(item);
      }
      this.content.append(list);
    }

    let message;
    if (calendar) {
      if (schedule?.error) message = "Kalendář svozu se nepodařilo načíst.";
      else if (!schedule?.names) message = "Načítám rozpis svozu…";
      else if (!matches.length) message = "Na tento den není plánovaný svoz.";
    } else if (!entities.length) message = "Vyber kalendář svozu.";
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
    name: "Plán svozu odpadu",
    description: "Vypíše plánovaný svoz podle vybraného kalendáře KTS a nastaveného předstihu.",
    preview: true,
  });
}
