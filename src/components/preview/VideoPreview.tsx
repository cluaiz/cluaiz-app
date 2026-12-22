import React from 'react';
import {
    VideoPreview as BaseVideoPreview,
    type VideoPreviewProps as BaseVideoPreviewProps,
} from '../../../packages/preview/src/VideoPreview';
import { resolveMediaUrl, resolveMediaUrlSync } from '../../utils/mediaResolver';

const APP_RESOLVER = { resolveSync: resolveMediaUrlSync, resolve: resolveMediaUrl };

export const VideoPreview: React.FC<Omit<BaseVideoPreviewProps, 'resolver'>> = (props) => (
    <BaseVideoPreview {...props} resolver={APP_RESOLVER} />
);
