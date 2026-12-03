import { FileIcon, FolderIcon } from 'react-material-icon-theme';

export function WorkItemIcon({ name, folder = false, size }: { name: string; folder?: boolean; size: number }) {
    if (folder) return <FolderIcon folderName={name} isOpen={false} size={size} />;
    const extension = name.includes('.') ? name.split('.').pop()?.toLowerCase() : undefined;
    return <FileIcon fileName={name} fileExtension={extension} languageId={extension} size={size} />;
}
