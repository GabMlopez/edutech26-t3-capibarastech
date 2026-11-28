import React from 'react';
import { ActivityStatus, ActivityType } from '@/types/activity';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'clase' | 'deber' | 'evaluacion' | 'status' | 'neutral' | 'warning' | 'success';
  status?: ActivityStatus;
  type?: ActivityType;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant,
  status,
  type,
  className = '',
}) => {
  let resolvedVariant = variant || 'neutral';

  if (type) {
    if (type === 'Clase') resolvedVariant = 'clase';
    else if (type === 'Deber') resolvedVariant = 'deber';
    else resolvedVariant = 'evaluacion';
  } else if (status) {
    if (status === 'Completada') resolvedVariant = 'success';
    else if (status === 'En curso') resolvedVariant = 'warning';
    else if (status === 'Atrasada') resolvedVariant = 'warning';
    else resolvedVariant = 'neutral';
  }

  const styles = {
    clase: 'border-[#43816d] bg-[#eaf1eb] text-[#295647]',
    deber: 'border-[#718ba0] bg-[#edf2f5] text-[#345369]',
    evaluacion: 'border-[#a36d3e] bg-[#f5eee5] text-[#6d4622]',
    neutral: 'border-[#dce2da] bg-[#f0f3ee] text-[#55635b]',
    warning: 'border-[#c18a43] bg-[#fbf5eb] text-[#86591e]',
    success: 'border-[#39745f] bg-[#e7f2ed] text-[#245946]',
    status: 'border-[#cbd4cc] bg-[#f6f8f4] text-[#40534a]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${styles[resolvedVariant]} ${className}`}
    >
      {children}
    </span>
  );
};
