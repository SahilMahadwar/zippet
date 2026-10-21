/**
 * FAQ accordion.
 *
 * Replaces the canvas DCLogic state machine that drove the artboard:
 *
 *   state = { faq: 0 };
 *   openFaq(i) => this.setState({ faq: this.state.faq === i ? -1 : i })
 *
 * i.e. one row open at a time, and clicking the open row closes it. Row 0 is
 * open on load, which is the initial state baked into the markup.
 *
 * The rows keep the design's own <div> so the inline styles render exactly as
 * drawn; `role="button"` + `tabindex="0"` + the Enter/Space handler give them
 * the keyboard behaviour and `aria-expanded` the Design System §07 baseline
 * asks for, without changing a single pixel.
 */
const rows = Array.from(
  document.querySelectorAll<HTMLElement>('[data-faq-row]'),
);

/**
 * The homepage nests its answer inside the row; the Design System's FA1 block
 * puts it alongside and points at it with aria-controls. Prefer the explicit
 * reference, fall back to a descendant.
 */
function panelOf(row: HTMLElement): HTMLElement | null {
  const id = row.getAttribute('aria-controls');
  // `id ? ... : null` rather than `id && ...`: an empty aria-controls makes
  // `id && ...` evaluate to the empty string, which `??` then treats as a hit
  // and returns instead of falling back to the descendant lookup.
  return (
    (id ? document.getElementById(id) : null) ??
    row.querySelector<HTMLElement>('[data-faq-panel]')
  );
}

function setRow(row: HTMLElement, open: boolean): void {
  row.setAttribute('aria-expanded', String(open));

  row.querySelector<SVGElement>('[data-faq-icon="open"]')
    ?.toggleAttribute('hidden', !open);
  row.querySelector<SVGElement>('[data-faq-icon="closed"]')
    ?.toggleAttribute('hidden', open);
  panelOf(row)?.toggleAttribute('hidden', !open);
}

function toggle(row: HTMLElement): void {
  const willOpen = row.getAttribute('aria-expanded') !== 'true';
  for (const other of rows) setRow(other, other === row && willOpen);
}

for (const row of rows) {
  row.addEventListener('click', () => toggle(row));
  row.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle(row);
    }
  });
}
