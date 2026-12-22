import { Navigate, useParams } from 'react-router';
import { ComparePage } from '../pages/ComparePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { useCopy } from '../components/CopyContext';
import { COMPETITOR_COMPARISONS, comparisonBySlug } from '../data/comparisons';
import { pageMeta } from '../data/seo';

export const meta = ({ params }: { params: { tool?: string } }) =>
  pageMeta(params.tool ? `/compare/${params.tool}` : '/compare');

export default function CompareRoute() {
  const { tool } = useParams();
  const onCopy = useCopy();
  if (!tool) return <Navigate to={`/compare/${COMPETITOR_COMPARISONS[0].slug}`} replace />;
  const comparison = comparisonBySlug(tool);
  if (!comparison) return <NotFoundPage />;
  return <ComparePage comparison={comparison} onCopy={onCopy} />;
}
