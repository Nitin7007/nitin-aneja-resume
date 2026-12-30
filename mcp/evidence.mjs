const plain = s => s.replaceAll('**', '');

/** Every resume line that mentions the term, with where it came from. Never infers. */
export function findEvidence(resume, term) {
  const escaped = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Whole-term match, so "Java" does not match "JavaScript".
  const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i');
  const lines = [
    ...resume.summary.split(/(?<=\.) (?=[A-Z])/).map(text => ({ source: 'Profile', text })),
    ...resume.jobs.flatMap(j => j.points.map(text => ({ source: `${j.title}, ${j.company}`, text }))),
    ...resume.projects.flatMap(p => [`Built with ${p.stack}`, ...p.points].map(text => ({ source: p.name, text }))),
    ...Object.entries(resume.skills).map(([group, text]) => ({ source: `Skills: ${group}`, text })),
  ];
  return lines.map(l => ({ ...l, text: plain(l.text) })).filter(l => re.test(l.text));
}
