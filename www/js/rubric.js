// SINAG 2026 Best Research Poster rubric (Guidelines §III-C, §V).
export const CRITERIA = [
  { id: 'content', name: 'Research content and accuracy', basis: 'Completeness, relevance and accuracy of content', weight: 25 },
  { id: 'innovation', name: 'Innovation and research contribution', basis: 'Originality and significance of technological contribution', weight: 20 },
  { id: 'design', name: 'Visual design and organization', basis: 'Readability, layout, graphics and visual hierarchy', weight: 20 },
  { id: 'clarity', name: 'Clarity of research communication', basis: 'Concise, effective communication of research', weight: 15 },
  { id: 'presentation', name: 'Poster presentation and Q&A', basis: 'Explanation and substantiation of the research', weight: 20 },
];

export const TIEBREAK = ['content', 'innovation', 'design'];

export const RATINGS = [
  { value: 5, label: 'Outstanding' },
  { value: 4, label: 'Very Satisfactory' },
  { value: 3, label: 'Satisfactory' },
  { value: 2, label: 'Fair' },
  { value: 1, label: 'Needs Improvement' },
];

export const TRACKS = {
  1: { short: 'ISDADS', name: 'Information Systems, Data Analytics, and Decision Support', venue: 'Laboratory 3 / exhibit area' },
  2: { short: 'ICIET', name: 'Intelligent Computing, IoT, and Emerging Technologies', venue: 'Laboratory 4 / exhibit area' },
};

export const EVALUATORS_PER_TRACK = 3;
export const ENTRIES_PER_TRACK = 11;

export function defaultRoster(track) {
  return Array.from({ length: ENTRIES_PER_TRACK }, (_, i) => ({
    code: `T${track}-PO-${String(i + 1).padStart(2, '0')}`,
    title: '',
    proponents: '',
  }));
}
