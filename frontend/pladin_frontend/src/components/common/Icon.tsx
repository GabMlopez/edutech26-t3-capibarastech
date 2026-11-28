import React from 'react';
import {
  Calendar,
  BookOpen,
  Plus,
  ChevronRight,
  ChevronLeft,
  Upload,
  Filter,
  Clock,
  Bell,
  CheckCircle2,
  AlertCircle,
  FileText,
  Layers,
  Sparkles,
  RefreshCw,
  Users,
  Building2,
  Menu,
  X,
  Download,
  Search,
  Check,
  Edit2,
  Trash2,
  FileCheck,
  HeartHandshake,
  AlertTriangle,
  Mic,
} from 'lucide-react';

export type IconName =
  | 'calendar'
  | 'book'
  | 'plus'
  | 'chevron'
  | 'chevron-left'
  | 'upload'
  | 'filter'
  | 'clock'
  | 'bell'
  | 'check-circle'
  | 'alert-circle'
  | 'file-text'
  | 'layers'
  | 'sparkles'
  | 'refresh'
  | 'users'
  | 'building'
  | 'menu'
  | 'close'
  | 'download'
  | 'search'
  | 'check'
  | 'edit'
  | 'trash'
  | 'evidence'
  | 'inclusion'
  | 'warning'
  | 'mic';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({ name, size = 17, className = '' }) => {
  const iconProps = { size, className, strokeWidth: 1.8, 'aria-hidden': true };

  switch (name) {
    case 'calendar':
      return <Calendar {...iconProps} />;
    case 'book':
      return <BookOpen {...iconProps} />;
    case 'plus':
      return <Plus {...iconProps} />;
    case 'chevron':
      return <ChevronRight {...iconProps} />;
    case 'chevron-left':
      return <ChevronLeft {...iconProps} />;
    case 'upload':
      return <Upload {...iconProps} />;
    case 'filter':
      return <Filter {...iconProps} />;
    case 'clock':
      return <Clock {...iconProps} />;
    case 'bell':
      return <Bell {...iconProps} />;
    case 'check-circle':
      return <CheckCircle2 {...iconProps} />;
    case 'alert-circle':
      return <AlertCircle {...iconProps} />;
    case 'file-text':
      return <FileText {...iconProps} />;
    case 'layers':
      return <Layers {...iconProps} />;
    case 'sparkles':
      return <Sparkles {...iconProps} />;
    case 'refresh':
      return <RefreshCw {...iconProps} />;
    case 'users':
      return <Users {...iconProps} />;
    case 'building':
      return <Building2 {...iconProps} />;
    case 'menu':
      return <Menu {...iconProps} />;
    case 'close':
      return <X {...iconProps} />;
    case 'download':
      return <Download {...iconProps} />;
    case 'search':
      return <Search {...iconProps} />;
    case 'check':
      return <Check {...iconProps} />;
    case 'edit':
      return <Edit2 {...iconProps} />;
    case 'trash':
      return <Trash2 {...iconProps} />;
    case 'evidence':
      return <FileCheck {...iconProps} />;
    case 'inclusion':
      return <HeartHandshake {...iconProps} />;
    case 'warning':
      return <AlertTriangle {...iconProps} />;
    case 'mic':
      return <Mic {...iconProps} />;
    default:
      return <Calendar {...iconProps} />;
  }
};
