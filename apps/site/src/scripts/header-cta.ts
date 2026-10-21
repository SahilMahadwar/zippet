/**
 * Reveal the header's "Add to Chrome" button only once the hero has scrolled
 * past. While the hero is on screen its own large CTA is doing the asking, so
 * the nav copy would just be repeating itself.
 *
 * The button keeps its box at all times and is hidden with `visibility`, not
 * `display`. The header's right-hand group is right-aligned, so a button that
 * occupies no space would let "Login" sit flush to the edge and then jump
 * inwards on reveal. Holding the box means nothing ever moves.
 *
 * An IntersectionObserver on the hero does the work -- no scroll listener, so
 * nothing runs on the main thread between crossings. The top margin is pulled
 * in by the header's own height so the switch fires as the hero's bottom edge
 * slides under the header rather than under the viewport top.
 */
const cta = document.querySelector<HTMLElement>('[data-chrome-cta]');
const hero = document.querySelector<HTMLElement>('[data-hero]');
const header = document.querySelector<HTMLElement>('header');

if (cta && hero && header) {
  let observer: IntersectionObserver | null = null;

  const observe = () => {
    observer?.disconnect();
    observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) cta.classList.toggle('is-visible', !entry.isIntersecting);
      },
      { rootMargin: `-${Math.round(header.offsetHeight)}px 0px 0px 0px` },
    );
    observer.observe(hero);
  };

  observe();

  // the header can change height if the nav wraps, which moves the threshold
  if ('ResizeObserver' in window) {
    let first = true;
    new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      observe();
    }).observe(header);
  }
}
