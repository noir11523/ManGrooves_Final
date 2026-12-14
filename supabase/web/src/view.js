// PHP supplies inert HTML so loading states and asynchronous API calls keep their
// original timing. Slots receive the same escaped values or trusted HTML fragments
// as the former template literals. Never parse a replacement as another slot.
const views = new Map();
for (const template of document.querySelectorAll('template[data-mg-view]')) {
  views.set(template.dataset.mgView, template.innerHTML);
  template.remove();
}

export function view(name, slots = {}) {
  const html = views.get(name);
  if (html === undefined) throw new Error('Missing page template: ' + name);
  return html.replace(/<!--mg:(\w+)-->|__mg_(\w+)__|data-mg-slot-(\w+)=""/g,
    (_, content, value, attribute) => {
      const key = content || value || attribute;
      if (!Object.hasOwn(slots, key)) throw new Error('Missing template value: ' + name + '.' + key);
      return String(slots[key]);
    });
}
