export const CRM_STAGES = [
    { id: 'new', label: 'New' },
    { id: 'contacted', label: 'Contacted' },
    { id: 'discussion', label: 'In discussion' },
    { id: 'converted', label: 'Converted' },
    { id: 'lost', label: 'Lost' },
    { id: 'on_hold', label: 'On hold' },
] as const;

export type LeadStageId = (typeof CRM_STAGES)[number]['id'];
