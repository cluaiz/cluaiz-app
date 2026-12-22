import React from 'react';
import {
    PdfPreview as BasePdfPreview,
    type PdfPreviewProps as BasePdfPreviewProps,
} from '../../../packages/preview/src/PdfPreview';
import { resolveMediaUrl, resolveMediaUrlSync } from '../../utils/mediaResolver';

const APP_RESOLVER = { resolveSync: resolveMediaUrlSync, resolve: resolveMediaUrl };

const openExternal = (url: string) => {
    if (/^https?:\/\//i.test(url)) {
        document.dispatchEvent(new CustomEvent('cluaiz:open-browser', { cancelable: true, detail: { url } }));
        return;
    }
    window.open(url, '_blank');
};

export const PdfPreview: React.FC<Omit<BasePdfPreviewProps, 'resolver' | 'onOpenExternal'>> = (props) => (
    <BasePdfPreview {...props} resolver={APP_RESOLVER} onOpenExternal={openExternal} />
);
