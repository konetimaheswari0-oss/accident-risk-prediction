import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { RiskCategory } from '../types';

interface RiskBadgeProps {
  category: RiskCategory | string;
  size?: 'sm' | 'md';
}

export function RiskBadge({ category, size = 'sm' }: RiskBadgeProps) {
  const normalized = category as RiskCategory;

  if (normalized === 'High Risk') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 text-red-700 font-medium whitespace-nowrap shrink-0 ${
          size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-xs'
        }`}
      >
        <ShieldAlert className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        <span>High Risk</span>
      </span>
    );
  }

  if (normalized === 'Medium Risk') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 text-amber-800 font-medium whitespace-nowrap shrink-0 ${
          size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-xs'
        }`}
      >
        <AlertTriangle className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        <span>Medium Risk</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 font-medium whitespace-nowrap shrink-0 ${
        size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <CheckCircle2 className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      <span>Low Risk</span>
    </span>
  );
}
