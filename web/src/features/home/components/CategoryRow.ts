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
        <button type="button" data-category="${i.label}" aria-pressed="${i.label === active}"
                class="pill whitespace-nowrap cursor-pointer select-none transition
                       hover:bg-brand-100 active:scale-95
                       ${i.label === active ? '!bg-brand-500 !text-white shadow' : ''}">
          <span>${i.icon}</span>${i.label}
        </button>
      `).join('')}
    </section>
  `;
}
