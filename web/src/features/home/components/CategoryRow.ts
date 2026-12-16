export interface CategoryItem {
  label: string;
  icon: string;
  /** /routes/places を部分一致で検索するキーワード（いずれかに一致すればピンを立てる） */
  keywords: string[];
}

export function CategoryRow(items: CategoryItem[], active: string | null = null): string {
  return `
    <section class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar">
      ${items.map(i => `
        <button data-category="${i.label}" aria-pressed="${i.label === active}"
                class="pill whitespace-nowrap ${i.label === active ? 'ring-2 ring-brand-500' : ''}">
          <span>${i.icon}</span>${i.label}
        </button>
      `).join('')}
    </section>
  `;
}
