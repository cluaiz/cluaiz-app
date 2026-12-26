import type { ComponentType } from 'react';
import { AlignLeft, CalendarClock, CalendarDays, CheckCircle2, CheckSquare, Edit3, Flag, Hourglass, List, Mail, Phone, Sparkles, Tag, Type, User, Users, XCircle } from '@cluaiz/ui/icon';
import type { FilterField, PageView } from './leadsQuery.ts';

type Icon = ComponentType<{ size?: number; className?: string }>;
export const VIEW_ICON: Record<PageView, Icon> = { all: Users, new_today: Sparkles, follow_up_due: CalendarClock, mine: User, won: CheckCircle2, lost: XCircle, unfinished: Hourglass };
export const FIELD_ICON: Record<FilterField['about'], Icon> = {
    stage: Flag, follow_up: CalendarClock, owner: User, tags: Tag, text: Type, long_text: AlignLeft, email: Mail, phone: Phone, chip: List, date: CalendarDays, yes_no: CheckSquare,
};
export const FORM_ICON: Icon = Edit3;
