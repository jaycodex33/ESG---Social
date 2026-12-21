import React from 'react';
import {
  Users,
  HardHat,
  HeartHandshake,
  AlertTriangle,
  Eye,
  Ambulance,
  BookOpen,
  Award,
  HandHeart,
  Accessibility,
  BadgeDollarSign,
  BarChart3,
  FileText,
  Search,
  ClipboardList,
  CheckCircle,
  MessageSquare,
  Scale,
} from 'lucide-react';
import { ModuleId } from '../types/esg';

export const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  employeeDetails: Users,
  employeeWelfare: HeartHandshake,
  safety: HardHat,
  sustainability: HeartHandshake,
  posh: Scale,
};

export const SUBMODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  warning: AlertTriangle,
  users: Users,
  heart: HeartHandshake,
  eye: Eye,
  ambulance: Ambulance,
  book: BookOpen,
  award: Award,
  handheart: HandHeart,
  accessibility: Accessibility,
  pay: BadgeDollarSign,
  impact: BarChart3,
  filetext: FileText,
  search: Search,
  clipboardlist: ClipboardList,
  checkcircle: CheckCircle,
  message: MessageSquare,
};
