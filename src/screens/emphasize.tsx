/** Renders `text` with each of `bold` (in order, first match) wrapped in <strong>. */
export function Emphasize({ text, bold }: { text: string; bold: string[] }) {
  const out: (string | preact.JSX.Element)[] = [];
  let rest = text;
  bold.forEach((b, i) => {
    const at = rest.indexOf(b);
    if (at < 0) return;
    out.push(rest.slice(0, at), <strong key={i}>{b}</strong>);
    rest = rest.slice(at + b.length);
  });
  out.push(rest);
  return <>{out}</>;
}
