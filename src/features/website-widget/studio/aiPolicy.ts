export interface WidgetAiPolicy {
    askName: boolean;
    askPhone: boolean;
    askNeed: boolean;
    mustNotAnswer: string;
    handoverTrigger: string;
    officeHoursEnabled: boolean;
    officeHoursStart: string;
    officeHoursEnd: string;
    officeHoursDays: string;
    officeHoursTimezone: string;
    outsideOfficeHoursText: string;
    consentText: string;
}

export const DEFAULT_WIDGET_AI_POLICY: WidgetAiPolicy = {
    askName: true,
    askPhone: false,
    askNeed: true,
    mustNotAnswer: '',
    handoverTrigger: 'When the visitor asks for a human, refund, legal help, or account billing.',
    officeHoursEnabled: false,
    officeHoursStart: '09:00',
    officeHoursEnd: '18:00',
    officeHoursDays: 'Mon-Fri',
    officeHoursTimezone: 'Asia/Kolkata',
    outsideOfficeHoursText: 'Our team is offline right now. Leave your contact details and we will reply during office hours.',
    consentText: 'By sharing your name or phone number, you agree that our team may contact you about this request.',
};

export function mergeWidgetAiPolicy(raw: unknown): WidgetAiPolicy {
    const base = { ...DEFAULT_WIDGET_AI_POLICY };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    const obj = raw as Partial<Record<keyof WidgetAiPolicy, unknown>>;
    return {
        askName: typeof obj.askName === 'boolean' ? obj.askName : base.askName,
        askPhone: typeof obj.askPhone === 'boolean' ? obj.askPhone : base.askPhone,
        askNeed: typeof obj.askNeed === 'boolean' ? obj.askNeed : base.askNeed,
        mustNotAnswer: typeof obj.mustNotAnswer === 'string' ? obj.mustNotAnswer : base.mustNotAnswer,
        handoverTrigger: typeof obj.handoverTrigger === 'string' ? obj.handoverTrigger : base.handoverTrigger,
        officeHoursEnabled: typeof obj.officeHoursEnabled === 'boolean' ? obj.officeHoursEnabled : base.officeHoursEnabled,
        officeHoursStart: typeof obj.officeHoursStart === 'string' && obj.officeHoursStart.trim() ? obj.officeHoursStart : base.officeHoursStart,
        officeHoursEnd: typeof obj.officeHoursEnd === 'string' && obj.officeHoursEnd.trim() ? obj.officeHoursEnd : base.officeHoursEnd,
        officeHoursDays: typeof obj.officeHoursDays === 'string' && obj.officeHoursDays.trim() ? obj.officeHoursDays : base.officeHoursDays,
        officeHoursTimezone: typeof obj.officeHoursTimezone === 'string' && obj.officeHoursTimezone.trim() ? obj.officeHoursTimezone : base.officeHoursTimezone,
        outsideOfficeHoursText: typeof obj.outsideOfficeHoursText === 'string' ? obj.outsideOfficeHoursText : base.outsideOfficeHoursText,
        consentText: typeof obj.consentText === 'string' ? obj.consentText : base.consentText,
    };
}
