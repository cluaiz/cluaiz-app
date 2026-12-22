export const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'svg', 'bmp', 'avif']);
export const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mkv', 'mov']);
export const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a']);

export const ARCHIVE_EXTENSIONS = new Set([
    'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'zst',
    'tgz', 'tbz2', 'txz', 'cab', 'deb', 'rpm', 'jar', 'war', 'ear', 'whl',
    'img', 'vmdk', 'vdi', 'qcow2', 'vhd', 'vhdx',
]);

export const EXECUTABLE_EXTENSIONS = new Set([
    'exe', 'msi', 'dll', 'bin', 'so', 'dylib', 'dmg', 'pkg', 'apk', 'sys',
    'com', 'scr', 'ocx', 'cpl', 'efi', 'ipa', 'aab',
    'o', 'obj', 'a', 'lib', 'elf', 'ko',
    'class', 'pyc', 'pyo', 'pyd', 'wasm', 'dex',
]);

export const OTHER_BINARY_EXTENSIONS = new Set([
    'db', 'sqlite', 'sqlite3', 'db3', 'sdb', 'rdb', 'mdb', 'accdb',
    'ttf', 'otf', 'woff', 'woff2', 'eot', 'fon',
    'docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt', 'odt', 'ods', 'odp',
    'blend', 'fbx', '3ds', 'max', 'dwg', 'dxf',
]);

const extOf = (fileName: string): string => fileName.split('.').pop()?.toLowerCase() || '';

export const isImageFile = (fileName: string): boolean => IMAGE_EXTENSIONS.has(extOf(fileName));
export const isVideoFile = (fileName: string): boolean => VIDEO_EXTENSIONS.has(extOf(fileName));
export const isAudioFile = (fileName: string): boolean => AUDIO_EXTENSIONS.has(extOf(fileName));
export const isPdfFile = (fileName: string): boolean => fileName.toLowerCase().endsWith('.pdf');
export const isMarkdownFile = (fileName: string): boolean => {
    const ext = extOf(fileName);
    return ext === 'md' || ext === 'markdown';
};
export const isArchiveFile = (fileName: string): boolean => ARCHIVE_EXTENSIONS.has(extOf(fileName));
export const isExecutableFile = (fileName: string): boolean => EXECUTABLE_EXTENSIONS.has(extOf(fileName));
export const isOtherBinaryFile = (fileName: string): boolean => OTHER_BINARY_EXTENSIONS.has(extOf(fileName));
export const isBinaryUnsupportedFile = (fileName: string): boolean =>
    isArchiveFile(fileName) || isExecutableFile(fileName) || isOtherBinaryFile(fileName);
export const isMediaOrBinaryFile = (fileName: string): boolean =>
    isImageFile(fileName) || isVideoFile(fileName) || isAudioFile(fileName) || isPdfFile(fileName) || isBinaryUnsupportedFile(fileName);
export const isPreviewableFile = (fileName: string): boolean =>
    isMediaOrBinaryFile(fileName) || isMarkdownFile(fileName);
