import {view} from './view.js';
import {esc} from './ui.js';

export function conditionScore(report) {
  const summary = report.condition_score_summary;
  const score = summary ? summary.score : report.health_score;
  const complete = score != null;
  const missing = (summary?.checks ?? []).filter(check => check.points == null).map(check => check.name);
  const note = complete && report.suggested_health === 'Unknown'
    ? 'Recorded condition is Unknown. Choose Correction.'
    : !complete ? (missing.length ? `Not scored: ${missing.join(', ')}.` : 'No total was saved for this report.') : '';
  return view('condition-total', {
    score: complete ? `${esc(score)} / 6` : 'Incomplete',
    suggested: esc(report.suggested_health??'Unknown'),
    final: report.final_health?`<p>Final condition: <strong>${esc(report.final_health)}</strong></p>`:'',
    note: note ? `<p>${esc(note)}</p>` : ''
  });
}
