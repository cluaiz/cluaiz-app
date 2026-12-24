import { createContext, useContext } from 'react';
import type { WidgetJsonDocument } from './widgetFileStore';

export type WidgetSaveStatus = 'loading' | 'idle' | 'saving' | 'saved' | 'load-error' | 'error';

export interface WidgetRuntimeContextValue {
    doc: WidgetJsonDocument | null;
    filePath: string;
    baseDir: string;
    saveStatus: WidgetSaveStatus;
    saveError: string;
    saveAssetFile: (prefix: string, file: File) => Promise<string>;
    exportJson: () => void;
    importJson: (rawText: string) => Promise<void>;
    resetAll: () => void;
}

export const WidgetRuntimeContext = createContext<WidgetRuntimeContextValue | null>(null);

export function useWidgetRuntime(): WidgetRuntimeContextValue | null {
    return useContext(WidgetRuntimeContext);
}
