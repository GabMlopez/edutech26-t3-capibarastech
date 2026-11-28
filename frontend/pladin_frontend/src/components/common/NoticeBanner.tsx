import React from 'react';
import { Icon } from './Icon';

interface NoticeBannerProps {
  message: string;
  onClose: () => void;
  type?: 'info' | 'warning' | 'success';
}

export const NoticeBanner: React.FC<NoticeBannerProps> = ({
  message,
  onClose,
  type = 'info',
}) => {
  if (!message) return null;

  const styles = {
    info: 'border-[#176b5d] bg-[#eaf1eb] text-[#315d4d]',
    warning: 'border-[#c18a43] bg-[#fcf6ee] text-[#82561e]',
    success: 'border-[#2d735d] bg-[#eaf2ee] text-[#205141]',
  };

  return (
    <div
      role="status"
      className={`mt-4 flex items-center justify-between border-l-2 px-4 py-3 text-xs font-medium ${styles[type]}`}
    >
      <div className="flex items-center gap-2">
        <Icon name="check-circle" size={15} />
        <span>{message}</span>
      </div>
      <button
        onClick={onClose}
        className="ml-4 text-xs opacity-70 hover:opacity-100"
        aria-label="Cerrar aviso"
      >
        ✕
      </button>
    </div>
  );
};
