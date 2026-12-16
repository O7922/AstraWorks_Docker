export function MapPreview(): string {
  return `
    <section class="relative card overflow-hidden aspect-[4/3] md:aspect-[16/9]">
      <iframe
        src="/features/map/3Dmap.html"
        class="absolute inset-0 w-full h-full border-0"
        title="3Dマップ"
        loading="lazy"
      ></iframe>
    </section>
  `;
}
