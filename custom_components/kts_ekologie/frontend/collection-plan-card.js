const cardType = "kts-tomorrow-card";
const refreshInterval = 5 * 60 * 1000;

function collectionDate(timeZone, daysAhead) {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric",
    month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name) => Number(local.find(({ type }) => type === name).value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day") + daysAhead))
    .toISOString().slice(0, 10);
}

const layouts = [
  { value: "focus", label: "Dnes na očích" },
  { value: "timeline", label: "Časová osa" },
  { value: "compact", label: "Kompaktní seznam" },
];

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function relativeDay(days) {
  if (days === 0) return "Dnes";
  if (days === 1) return "Zítra";
  return `Za ${days} ${days <= 4 ? "dny" : "dní"}`;
}

function wasteKind(name) {
  const text = name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (text.includes("plast")) return "plastic";
  if (text.includes("papir")) return "paper";
  if (text.includes("bio")) return "bio";
  if (text.includes("komunalni") || text.includes("smesny")) return "mixed";
  return "other";
}

function groupCollections(events, today) {
  const days = new Map();
  for (const event of events) {
    const date = event.start?.date;
    if (!date || date < today || !event.summary) continue;
    if (!days.has(date)) days.set(date, new Set());
    days.get(date).add(event.summary);
  }
  return [...days.keys()].sort().map((date) => ({
    date,
    days: (Date.parse(date) - Date.parse(today)) / 86400000,
    names: [...days.get(date)],
  }));
}

const styles = `
  ha-card { padding: 16px; }
  h2 { font-size: 17px; margin: 0 0 2px; }
  .sub, .date, .message { color: var(--secondary-text-color); }
  .sub { font-size: 12px; }
  .entries, .message { margin-top: 12px; }
  .entry { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px;
    align-items: baseline; padding: 9px 0; border-top: 1px solid var(--divider-color); }
  .entry:first-child { border-top: 0; }
  .date { font-size: 12px; }
  .items { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 4px 12px; }
  .item { display: inline-flex; gap: 6px; align-items: baseline; }
  .item::before { content: ""; border-radius: 50%; width: 9px; height: 9px; flex: none;
    background: var(--waste-color, var(--secondary-text-color)); }
  .plastic { --waste-color: #e6b625; } .paper { --waste-color: #559afa; }
  .bio { --waste-color: #a97450; } .mixed { --waste-color: #fff; }
  .mixed::before { outline: 1px solid #888; }
  .entry.soon .when { color: var(--primary-color); }
  .focus .hero { border: 0; border-radius: 12px; padding: 13px;
    background: color-mix(in srgb, var(--primary-color) 12%, transparent); }
  .focus .hero .when { font-size: 22px; color: var(--primary-text-color); }
  .focus .hero .items { margin-top: 3px; }
  .timeline .entry { position: relative; border: 0; border-inline-start: 2px solid var(--divider-color);
    margin-inline-start: 4px; padding-inline-start: 14px; }
  .timeline .entry::before { content: ""; position: absolute; inset-inline-start: -6px; top: 15px;
    border-radius: 50%; width: 10px; height: 10px; background: var(--secondary-text-color); }
  .timeline .entry.soon::before { background: var(--primary-color); }
  .compact .entry { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 0 8px; padding: 6px 0; }
  .compact .date { grid-column: 1; grid-row: 2; }
  .compact .items { grid-column: 2; grid-row: 1 / span 2; }
`;

class KtsTomorrowCard extends HTMLElement {
  static getStubConfig() {
    return { days_ahead: 2, layout: "focus" };
  }

  static getConfigForm() {
    return {
      schema: [{
        name: "calendar",
        required: true,
        selector: { entity: { filter: [{ domain: "calendar", integration: "kts_ekologie" }] } },
      }, {
        name: "days_ahead",
        selector: { number: { min: 0, max: 30, step: 1, mode: "box" } },
      }, {
        name: "layout",
        selector: { select: { options: layouts, mode: "dropdown" } },
      }],
      computeLabel: ({ name }) => ({
        calendar: "Kalendář svozu", days_ahead: "Předstih zvýraznění ve dnech", layout: "Vzhled karty",
      })[name],
    };
  }

  setConfig(config) {
    const daysAhead = config.days_ahead ?? 2;
    const layout = config.layout ?? "focus";
    if (!Number.isInteger(daysAhead) || daysAhead < 0 || daysAhead > 30) {
      throw new Error("Předstih musí být celé číslo od 0 do 30 dnů.");
    }
    if (!layouts.some((option) => option.value === layout)) throw new Error("Neznámý vzhled karty.");
    this.config = { ...config, days_ahead: daysAhead, layout };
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
    const today = collectionDate(zone, 0);
    const key = `${calendar}|${today}`;
    const previous = this.schedule?.key === key ? this.schedule : undefined;
    if (previous && Date.now() - previous.requested < refreshInterval) return;

    const schedule = { key, requested: Date.now(), groups: previous?.groups };
    this.schedule = schedule;
    this.render();
    try {
      const end = collectionDate(zone, 367);
      const query = new URLSearchParams({ start: `${today}T00:00:00`, end: `${end}T00:00:00` });
      const events = await hass.callApi("GET", `calendars/${encodeURIComponent(calendar)}?${query}`);
      schedule.groups = groupCollections(events, today);
    } catch {
      schedule.error = true;
    }
    if (this.schedule === schedule) this.render();
  }

  getCardSize() {
    return this.config?.layout === "compact" ? 3 : 4;
  }

  render() {
    const hass = this.homeAssistant;
    if (!this.config || !hass) return;
    if (!this.content) {
      const root = this.attachShadow({ mode: "open" });
      this.content = element("ha-card", "");
      root.append(element("style", "", styles), this.content);
    }

    const { calendar, entities = [], layout, days_ahead: daysAhead } = this.config;
    const today = collectionDate(hass.config.time_zone, 0);
    const schedule = this.schedule?.key === `${calendar}|${today}` ? this.schedule : undefined;
    const calendarState = hass.states[calendar];
    const sensorStates = entities.map((id) => hass.states[id]);
    const groups = calendar ? schedule?.groups : groupCollections(
      sensorStates.map((state) => ({
        start: { date: /^\d{4}-\d{2}-\d{2}$/.test(state?.state) ? state.state : undefined },
        summary: state?.attributes.friendly_name ?? state?.entity_id,
      })), today
    );

    this.content.className = layout;
    this.content.replaceChildren(element("h2", "", "Plán svozu odpadu"));
    if (calendarState?.attributes.friendly_name) {
      this.content.append(element("div", "sub", calendarState.attributes.friendly_name));
    }

    let message;
    if (!calendar && !entities.length) message = "Vyber kalendář svozu.";
    else if (calendar && (schedule?.error || ["unknown", "unavailable"].includes(calendarState?.state))) {
      message = "Rozpis svozu se nepodařilo načíst.";
    } else if (calendar && !groups) message = "Načítám rozpis svozu…";
    else if (!calendar && sensorStates.some((state) => !state || ["unknown", "unavailable"].includes(state.state))) {
      message = "Některé termíny nejsou dostupné.";
    } else if (!groups.length) message = "V dostupném rozpisu nejsou další svozy.";
    if (message) {
      this.content.append(element("p", "message", message));
      if (calendar || !groups?.length) return;
    }
    if (!groups[0] || groups[0].days !== 0) {
      this.content.append(element("div", "sub", "Dnes není v rozpisu svoz."));
    }

    const entries = element("div", "entries");
    let laterCount = 0;
    for (const [index, group] of groups.entries()) {
      if (group.days > daysAhead && laterCount++ >= 3) break;
      const hero = layout === "focus" && index === 0;
      const row = element("div", `entry${hero ? " hero" : ""}${group.days <= daysAhead ? " soon" : ""}`);
      const when = hero && group.days === 0 ? "Dnes se sváží"
        : hero && group.days > daysAhead ? "Nejbližší svoz" : relativeDay(group.days);
      const date = new Intl.DateTimeFormat("cs", { day: "numeric", month: "numeric", timeZone: "UTC" })
        .format(new Date(group.date));
      const items = element("div", "items");
      for (const name of group.names) items.append(element("span", `item ${wasteKind(name)}`, name));
      row.append(element("strong", "when", when), element("span", "date", date), items);
      entries.append(row);
    }
    this.content.append(entries);
  }
}

if (!customElements.get(cardType)) {
  customElements.define(cardType, KtsTomorrowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: cardType,
    name: "Plán svozu odpadu",
    description: "Ukáže dnešní a blížící se svozy ve třech volitelných vzhledech.",
    preview: true,
  });
}
