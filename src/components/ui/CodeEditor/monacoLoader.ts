// Monaco from the App's own bundle, not from a CDN.
// @monaco-editor/react downloads Monaco from cdn.jsdelivr.net unless loader.config gets an instance
// (its README, "use monaco-editor as an npm package"), so without this the editors stay empty offline.
// Worker paths follow the package "exports" map ("./*" -> "./esm/vs/*.js"). The language workers are bundled by Vite (`?worker`) and started only when an editor needs them.
import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import CssWorker from 'monaco-editor/language/css/css.worker?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker';
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker';

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
        if (label === 'json') return new JsonWorker();
        if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker();
        if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker();
        if (label === 'typescript' || label === 'javascript') return new TsWorker();
        return new EditorWorker();
    },
};

loader.config({ monaco });
