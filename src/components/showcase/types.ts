export type ComponentId =
    | 'typography'
    | 'radius'
    | 'colors'
    | 'themestudio'
    | 'button'
    | 'input'
    | 'toggleswitch'
    | 'elasticslider'
    | 'badge'
    | 'tag'
    | 'contextchip'
    | 'datedivider'
    | 'customdropdown'
    | 'calendardropdown'
    | 'filterdropdown'
    | 'actiondropdown'
    | 'dialog'
    | 'portmodal'
    | 'labelmodal'
    | 'emojipicker'
    | 'borderglow'
    | 'clickspark'
    | 'richhovercard'
    | 'backlight'
    | 'tooltip'
    | 'toast'
    | 'animatedicons'
    | 'binarypreview'
    | 'card';

export interface ComponentNavGroup {
    group: string;
    items: {
        id: ComponentId;
        label: string;
        path: string;
        description: string;
        tag?: string;
    }[];
}
