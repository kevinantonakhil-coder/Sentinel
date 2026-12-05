import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Cpu,
  Database,
  FileSearch,
  FolderKanban,
  Network,
  Plug,
  Radar,
  Settings,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { PageId } from '../../types/sentinel';

export interface NavItemConfig {
  id: PageId;
  label: string;
  section: string;
  icon: LucideIcon;
}

export interface NavSectionConfig {
  title: string;
  items: NavItemConfig[];
}

export const NAV_SECTIONS: NavSectionConfig[] = [
  {
    title: 'Main',
    items: [
      { id: 'command-center', label: 'Command Center', section: 'Main', icon: Activity },
      { id: 'event-explorer', label: 'Event Explorer', section: 'Main', icon: FileSearch },
      { id: 'investigations', label: 'Investigations', section: 'Main', icon: FolderKanban },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { id: 'intelligence-engine', label: 'Intelligence Engine', section: 'Intelligence', icon: Cpu },
      { id: 'detection-studio', label: 'Detection Studio', section: 'Intelligence', icon: ShieldAlert },
      { id: 'threat-intelligence', label: 'Threat Intelligence', section: 'Intelligence', icon: Radar },
      { id: 'relationship-explorer', label: 'Relationship Explorer', section: 'Intelligence', icon: Network },
      { id: 'analytics-lab', label: 'Analytics Lab', section: 'Intelligence', icon: BarChart3 },
    ],
  },
  {
    title: 'Platform',
    items: [
      { id: 'data-gateway', label: 'Data Gateway', section: 'Platform', icon: Database },
      { id: 'integration-hub', label: 'Integration Hub', section: 'Platform', icon: Plug },
    ],
  },
  {
    title: 'Management',
    items: [
      { id: 'workspace', label: 'Workspace', section: 'Management', icon: Briefcase },
      { id: 'administration', label: 'Administration', section: 'Management', icon: Sliders },
      { id: 'settings', label: 'Settings', section: 'Management', icon: Settings },
    ],
  },
];

export const PAGE_METADATA: Record<PageId, { title: string; section: string }> =
  NAV_SECTIONS.reduce(
    (acc, sec) => {
      for (const item of sec.items) {
        acc[item.id] = { title: item.label, section: sec.title };
      }
      return acc;
    },
    {} as Record<PageId, { title: string; section: string }>,
  );
