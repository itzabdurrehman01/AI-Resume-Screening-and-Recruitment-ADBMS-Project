export default function ScoreDisplay({ score }) {
  if (score == null || score === '') return <span className="badge badge-pending">Pending</span>;
  const num = parseFloat(score);
  const cls = num >= 70 ? 'score-high' : num >= 40 ? 'score-mid' : 'score-low';
  return <span className={`score-ring ${cls}`}>{Math.round(num)}%</span>;
}
