/** The journey's style writer: every style the journey sets goes through it. */

export interface Styler {
  /** Sets `property` on `element`, unless it already holds `value`. */
  set: (element: HTMLElement, property: string, value: string) => void;
  /** Removes every style set so far, giving the elements their stylesheet's styles back. */
  reset: () => void;
}

/**
 * Writes styles only when they change, so that a resting scene costs the browser nothing, and remembers them, so
 * that the list gets its own styles back when the journey stops.
 */
export function styler(): Styler {
  const last = new Map<HTMLElement, Map<string, string>>();
  return {
    set: (element, property, value) => {
      let values = last.get(element);
      if (!values) {
        values = new Map();
        last.set(element, values);
      }
      if (values.get(property) === value) return;
      values.set(property, value);
      element.style.setProperty(property, value);
    },
    reset: () => {
      last.forEach((values, element) => {
        values.forEach((_, property) => {
          element.style.removeProperty(property);
        });
      });
      last.clear();
    },
  };
}
