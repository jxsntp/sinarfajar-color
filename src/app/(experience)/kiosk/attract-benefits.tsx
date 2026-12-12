/** Three picture cues for what the right season does: glowing skin, lively eyes, shining jewelry. */
const icons = [
  // A face with closed, smiling eyes and light radiating around it.
  <svg key="skin" viewBox="0 0 64 64" aria-hidden>
    <circle cx="32" cy="32" r="14" />
    <path d="M26 30q2 -2.4 4 0M34 30q2 -2.4 4 0M27 37q5 4.5 10 0" />
    <path className="glow" d="M32 6v6M32 52v6M6 32h6M52 32h6M13.6 13.6l4.2 4.2M46.2 46.2l4.2 4.2M13.6 50.4l4.2 -4.2M46.2 17.8l4.2 -4.2" />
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
