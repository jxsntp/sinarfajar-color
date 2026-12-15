/** Three picture cues for what the right season does: glowing skin, lively eyes, shining jewelry. */
const icons = [
  // A serene face with side-swept hair, a dewy cheek highlight and four-point sparkles.
  <svg key="skin" viewBox="0 0 64 64" aria-hidden>
    <path d="M20 30c0-10 5.4-16 12-16s12 6 12 16c0 9.6-5.2 18-12 18s-12-8.4-12-18z" />
    <path d="M19.6 31c1-9 6-17 13.4-17.2C40 13.6 45 19 44.6 28c-4.6-.4-10.4-3.4-13.6-8.4-1.6 4.6-5.8 8.8-11.4 11.4z" />
    <path d="M25.6 34.4q2.2 1.8 4.4 0M34 34.4q2.2 1.8 4.4 0M29.4 41.6q2.6 1.6 5.2 0" />
    <path d="M27 48.4v5.2M37 48.4v5.2" />
    <path className="glow" d="M39.6 37.4q.4 -1.6 2 -2" />
    <path className="glow" d="M11 14c.6 3.6 1.8 4.8 5.4 5.4c-3.6 .6-4.8 1.8-5.4 5.4c-.6-3.6-1.8-4.8-5.4-5.4c3.6-.6 4.8-1.8 5.4-5.4z" />
    <path className="glow" d="M53 32c.5 2.8 1.4 3.7 4.2 4.2c-2.8 .5-3.7 1.4-4.2 4.2c-.5-2.8-1.4-3.7-4.2-4.2c2.8-.5 3.7-1.4 4.2-4.2z" />
    <path className="glow" d="M50 9v4M48 11h4M13 44v3.4M11.3 45.7h3.4" />
  </svg>,
  // An eye with a bright catchlight and a sparkle.
  <svg key="eyes" viewBox="0 0 64 64" aria-hidden>
    <path d="M6 34q26 -28 52 0q-26 24 -52 0z" />
    <circle cx="32" cy="33" r="9" />
    <circle className="fill" cx="35" cy="30" r="2.6" />
    <path className="glow" d="M50 8v10M45 13h10" />
  </svg>,
  // A cut gemstone with facets and sparkles.
  <svg key="jewelry" viewBox="0 0 64 64" aria-hidden>
    <path d="M18 20h28l8 10l-22 26l-22 -26z" />
    <path d="M10 30h44M24 20l-4 10l12 26l12 -26l-4 -10M32 20l-6 10M32 20l6 10" />
    <path className="glow" d="M51 7v8M47 11h8M10 43v7M6.5 46.5h7" />
  </svg>,
];

export function AttractBenefits({ labels }: { labels: readonly string[] }) {
  return (
    <ul className="attract-benefits">
      {labels.map((label, i) => (
        <li key={label}>
          {icons[i]}
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}
