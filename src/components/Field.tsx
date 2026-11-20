import type { Program } from "../data";

export function Field({ program, className }: { program: Program; className?: string }) {
  return (
    <div
      className={className ? `field ${className}` : "field"}
      style={{ background: program.field, color: program.ink }}
    >
      <svg className="field-svg" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Motif program={program} />
      </svg>
      <span className="field-index">{program.index}</span>
      {program.live ? (
        <span className="field-live">
          <i className="tally" />
          Live
        </span>
      ) : null}
    </div>
  );
}

function Motif({ program }: { program: Program }) {
  const { motif, ink, accent } = program;
  if (motif === "rule") {
    return (
      <>
        <line x1="0" y1="58" x2="160" y2="58" stroke={ink} strokeWidth="0.6" />
        <rect x="108" y="0" width="16" height="90" fill={accent} />
      </>
    );
  }
  if (motif === "circle") {
    return (
      <>
        <circle cx="78" cy="45" r="24" fill="none" stroke={ink} strokeWidth="0.7" />
        <circle cx="90" cy="45" r="8" fill={accent} />
      </>
    );
  }
  if (motif === "cross") {
    return (
      <>
        <line x1="18" y1="45" x2="142" y2="45" stroke={ink} strokeWidth="0.6" />
        <line x1="80" y1="12" x2="80" y2="78" stroke={ink} strokeWidth="0.6" />
        <rect x="86" y="38" width="12" height="12" fill="none" stroke={accent} strokeWidth="0.8" />
      </>
    );
  }
  if (motif === "arc") {
    return (
      <>
        <path d="M18 78 A70 70 0 0 1 142 78" fill="none" stroke={accent} strokeWidth="10" opacity="0.85" />
        <line x1="14" y1="56" x2="146" y2="56" stroke={ink} strokeWidth="0.6" />
      </>
    );
  }
  if (motif === "grid") {
    return (
      <>
        {Array.from({ length: 7 }, (_, index) => (
          <line key={`v${index}`} x1={20 + index * 20} y1="8" x2={20 + index * 20} y2="82" stroke={ink} strokeWidth="0.4" opacity="0.7" />
        ))}
        {Array.from({ length: 4 }, (_, index) => (
          <line key={`h${index}`} x1="16" y1={16 + index * 18} x2="144" y2={16 + index * 18} stroke={ink} strokeWidth="0.4" opacity="0.7" />
        ))}
        <rect x="80" y="34" width="20" height="18" fill={accent} />
      </>
    );
  }
  return (
    <>
      <line x1="18" y1="70" x2="146" y2="22" stroke={ink} strokeWidth="0.7" />
      <polygon points="96,0 118,0 62,90 40,90" fill={accent} />
    </>
  );
}
