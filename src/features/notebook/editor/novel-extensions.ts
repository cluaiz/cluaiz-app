import {
    TiptapImage,
    TiptapLink,
    UpdatedImage,
    TaskList,
    TaskItem,
    HorizontalRule,
    StarterKit,
    Placeholder,
    TiptapUnderline,
} from "novel";
import Document from "@tiptap/extension-document";
import { Markdown } from "tiptap-markdown";
import { Extension } from "@tiptap/core";
import { InlineStyle, ColorHighlightExtension } from "./color-extension";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import CharacterCount from "@tiptap/extension-character-count";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { common, createLowlight } from "lowlight";
import { CodeBlockComponent } from "./CodeBlockComponent";

const lowlight = createLowlight(common);

// Force First Node as Heading (The Title Constraint)
// This strictly enforces that the first node is a heading and prevents it from being deleted or converted.
export const TitleDocument = Document.extend({
    content: "heading block*",
});

import { UploadImagesPlugin } from "novel";
import { cx } from "class-variance-authority";

// Implement Dual Placeholders
export const CustomPlaceholder = Placeholder.configure({
    placeholder: ({ node }: { node: any }) => {
        if (node.type.name === "heading" && node.attrs.level === 1) {
            return "Knowledge Doc Title...";
        }
        return "Knowledge Doc write... or press '/' for commands...";
    },
    showOnlyWhenEditable: false,
    includeChildren: false,
    emptyNodeClass: "is-empty",
});

const tiptapLink = TiptapLink.configure({
    HTMLAttributes: {
        class: cx(
            "text-muted-foreground underline underline-offset-[3px] hover:text-primary transition-colors cursor-pointer",
        ),
    },
});

const tiptapImage = TiptapImage.extend({
    addProseMirrorPlugins() {
        return [
            UploadImagesPlugin({
                imageClass: cx("opacity-40 rounded-[var(--radius-lg)] border border-stone-200 object-cover"),
            }),
        ];
    },
}).configure({
    allowBase64: true,
    HTMLAttributes: {
        class: cx("rounded-[var(--radius-lg)] border border-muted"),
    },
});

const updatedImage = UpdatedImage.configure({
    HTMLAttributes: {
        class: cx("rounded-[var(--radius-lg)] border border-muted"),
    },
});

const taskList = TaskList.configure({
    HTMLAttributes: {
        class: cx("not-prose pl-sm"),
    },
});
const taskItem = TaskItem.configure({
    HTMLAttributes: {
        class: cx("flex items-start my-lg"),
    },
    nested: true,
});

const horizontalRule = HorizontalRule.configure({
    HTMLAttributes: {
        class: cx("mt-lg mb-xl border-t border-muted-foreground"),
    },
});

const starterKit = StarterKit.configure({
    bulletList: {
        HTMLAttributes: {
            class: cx("list-disc list-outside leading-3 -mt-sm"),
        },
    },
    orderedList: {
        HTMLAttributes: {
            class: cx("list-decimal list-outside leading-3 -mt-sm"),
        },
    },
    listItem: {
        HTMLAttributes: {
            class: cx("leading-normal -mb-sm"),
        },
    },
    blockquote: {
        HTMLAttributes: {
            class: cx("border-l-4 border-primary"),
        },
    },
    codeBlock: false,
    code: {
        HTMLAttributes: {
            class: cx("rounded-[var(--radius-md)] bg-muted px-1.5 py-xs font-mono font-medium"),
            spellcheck: "false",
        },
    },
    horizontalRule: false,
    dropcursor: {
        color: "#DBEAFE",
        width: 4,
    },
    gapcursor: false,
});

export const defaultExtensions = [
    TitleDocument,
    starterKit.configure({
        document: false,
    }),
    CustomPlaceholder,
    tiptapLink,
    tiptapImage,
    updatedImage,
    taskList,
    taskItem,
    horizontalRule,
    TiptapUnderline,
    InlineStyle,
    ColorHighlightExtension,
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    CharacterCount.configure({ limit: 12000 }),
    CodeBlockLowlight.extend({
        addNodeView() {
            return ReactNodeViewRenderer(CodeBlockComponent);
        },
    }).configure({ lowlight }),
];

/** Task lists are written without blank lines between items, as tiptap-markdown does for the other lists */
const TightTaskList = Extension.create({
    name: 'tightTaskList',
    addGlobalAttributes: () => [{ types: ['taskList'], attributes: { tight: { default: true, rendered: false } } }],
});

/** For a Markdown file on disk: any first block, no length limit, and Markdown in and out */
export const markdownExtensions = [
    Document,
    ...defaultExtensions.filter(extension => !['doc', 'characterCount', 'placeholder'].includes(extension.name)),
    Placeholder.configure({ placeholder: "Write, or press '/' for blocks", includeChildren: false, emptyNodeClass: 'is-empty' }),
    TightTaskList,
    Markdown.configure({ html: true, bulletListMarker: '-', transformPastedText: true }),
];
