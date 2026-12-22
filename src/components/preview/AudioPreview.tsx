import React from 'react';
import {
    AudioPreview as BaseAudioPreview,
    type AudioPreviewProps as BaseAudioPreviewProps,
} from '../../../packages/preview/src/AudioPreview';
import { resolveMediaUrl, resolveMediaUrlSync } from '../../utils/mediaResolver';

const APP_RESOLVER = { resolveSync: resolveMediaUrlSync, resolve: resolveMediaUrl };

export const AudioPreview: React.FC<Omit<BaseAudioPreviewProps, 'resolver'>> = (props) => (
    <BaseAudioPreview {...props} resolver={APP_RESOLVER} />
);
