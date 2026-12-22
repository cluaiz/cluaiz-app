import React from 'react';
import {
    ImagePreview as BaseImagePreview,
    type ImagePreviewProps as BaseImagePreviewProps,
} from '../../../packages/preview/src/ImagePreview';
import { resolveMediaUrl, resolveMediaUrlSync } from '../../utils/mediaResolver';

const APP_RESOLVER = { resolveSync: resolveMediaUrlSync, resolve: resolveMediaUrl };

export const ImagePreview: React.FC<Omit<BaseImagePreviewProps, 'resolver'>> = (props) => (
    <BaseImagePreview {...props} resolver={APP_RESOLVER} />
);
