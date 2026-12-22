/**
 * Skills tab tools: filter, sort and reset. Presentation only; reads the rendered rows and never touches the actor.
 *
 * The segmented buttons and the Filter dropdown show one shared state object, kept by the sheet so it survives a rerender. Custom skills have
 * training and focus but no favourite, so Favorited never matches them.
 */
const SORTERS = {
  name: () => 0,
  ability: (a, b) => (a.dataset.ability || '').localeCompare(b.dataset.ability || ''),
  'total-desc': (a, b) => Number(b.dataset.total || 0) - Number(a.dataset.total || 0),
  'total-asc': (a, b) => Number(a.dataset.total || 0) - Number(b.dataset.total || 0)
};
const EMPTY_TEXT = {
  trained: 'No trained skills.',
  favorited: 'No favorited skills. Use the star on a skill to add one.',
  focused: 'No skills with Skill Focus.',
  custom: 'No custom skills have been added.'
};

const byLabel = (a, b) => (a.dataset.label || '').localeCompare(b.dataset.label || '');
const show = (element, visible) => { if (element) element.style.display = visible ? '' : 'none'; };

function matchesFilter(row, filter, isCustom) {
  switch (filter) {
    case 'trained': return row.dataset.trained === 'true';
    case 'favorited': return row.dataset.favorite === 'true';
    case 'focused': return row.dataset.focused === 'true';
    case 'custom': return isCustom;
    default: return true;
  }
}

/** Put `nodes` in this order inside `parent`; an already ordered list is left alone so a focused field keeps its focus. */
function reorder(parent, nodes) {
  const wanted = new Set(nodes);
  const current = Array.from(parent.children).filter((node) => wanted.has(node));
  if (current.some((node, index) => node !== nodes[index])) parent.append(...nodes);
}

/** @returns {() => void} re-applies the current filter and sort, for callers that change a row's data */
export function activateSkillsTools(html, state, { signal } = {}) {
  const list = html.querySelector('.skills-list');
  const customSection = html.querySelector('.swse-concept-custom-skills');
  const customList = customSection?.querySelector('.swse-concept-ledger') ?? null;
  const emptyMessage = html.querySelector('[data-skills-empty]');
  const filterSelects = html.querySelectorAll('[data-action="filter-skills"]');
  const sortSelects = html.querySelectorAll('[data-action="sort-skills"]');
  const segments = html.querySelectorAll('[data-action="set-skills-filter"]');

  const apply = () => {
    const { filter } = state;
    filterSelects.forEach((select) => { select.value = filter; });
    sortSelects.forEach((select) => { select.value = state.sort; });
    segments.forEach((button) => {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    const compare = (a, b) => (SORTERS[state.sort] ?? SORTERS.name)(a, b) || byLabel(a, b);
    const rows = Array.from(list?.querySelectorAll('.skill-row-container') ?? []).sort(compare);
    const customRows = Array.from(customList?.querySelectorAll('.swse-concept-custom-skill-row') ?? []).sort(compare);
    const extraUses = new Map(Array.from(list?.querySelectorAll('.skill-extra-uses') ?? [], (section) => [section.dataset.skill, section]));

    let shown = 0;
    for (const row of rows) {
      const visible = matchesFilter(row, filter, false);
      if (visible) shown++;
      show(row, visible);
      show(extraUses.get(row.dataset.skill), visible);
    }
    let customShown = 0;
    for (const row of customRows) {
      const visible = matchesFilter(row, filter, true);
      if (visible) customShown++;
      show(row, visible);
    }
    if (list) reorder(list, rows.flatMap((row) => [row, extraUses.get(row.dataset.skill)].filter(Boolean)));
    if (customList) reorder(customList, customRows);

    // All and Custom always show the custom section, with its own empty state and Add button.
    const sectionVisible = Boolean(customSection) && (filter === 'all' || filter === 'custom' || customShown > 0);
    show(customSection, sectionVisible);
    if (emptyMessage) {
      const empty = filter !== 'all' && shown === 0 && !sectionVisible;
      emptyMessage.textContent = empty ? EMPTY_TEXT[filter] ?? '' : '';
      emptyMessage.hidden = !empty;
    }
  };

  const set = (change) => { Object.assign(state, change); apply(); };
  filterSelects.forEach((select) => select.addEventListener('change', () => set({ filter: select.value }), { signal }));
  sortSelects.forEach((select) => select.addEventListener('change', () => set({ sort: select.value }), { signal }));
  segments.forEach((button) => button.addEventListener('click', (event) => {
    event.preventDefault();
    set({ filter: button.dataset.filter || 'all' });
  }, { signal }));
  html.querySelectorAll('[data-action="reset-skills-tools"]').forEach((button) => button.addEventListener('click', (event) => {
    event.preventDefault();
    set({ filter: 'all', sort: 'name' });
  }, { signal }));

  apply();
  return apply;
}
