import { Brain, ChartColumn, ChartLine, FileText, Globe, MessageSquare, Table, Star, Square } from '@cluaiz/ui/icon/lucide';
import type { Area } from './measures.ts';
import type { FormId } from './reportShape.ts';

export const AREA_ICONS: Record<Area, typeof Star> = { Sales: Star, Chats: MessageSquare, 'AI and team': Brain, Website: Globe, Forms: FileText };
export const FORMS: Record<FormId, { label: string; icon: typeof Star }> = { number: { label: 'Number', icon: Square }, line: { label: 'Line', icon: ChartLine }, bars: { label: 'Bars', icon: ChartColumn }, table: { label: 'Table', icon: Table } };
