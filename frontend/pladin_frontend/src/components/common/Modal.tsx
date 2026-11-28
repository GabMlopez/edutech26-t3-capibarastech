import React from 'react';
import { Icon } from './Icon';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  category?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  category = 'Planificación',
  children,
  maxWidth = 'md',
}) => {
  if (!isOpen) return null;

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17231e]/40 p-4 backdrop-blur-[1px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${widthClasses[maxWidth]} max-h-[90vh] overflow-y-auto border border-[#dce2da] bg-[#fbfcf9] p-6 shadow-xl transition-all`}
      >
        <div className="flex items-center justify-between border-b border-[#e1e6df] pb-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#829087]">
              {category}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-[-0.2px] text-[#1d2c25]">
              {title}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-7 w-7 items-center justify-center rounded text-[#718078] hover:bg-[#edf2ec] hover:text-[#202b28]"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
};
