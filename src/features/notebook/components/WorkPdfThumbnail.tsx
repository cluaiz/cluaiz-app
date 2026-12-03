export function WorkPdfThumbnail({ url, name, ready, onLoad, onError }: {
    url: string; name: string; ready: boolean; onLoad: () => void; onError: () => void;
}) {
    return (
        <iframe title={name} src={`${url}#page=1&toolbar=0&navpanes=0&view=FitH`} tabIndex={-1}
            className={`pointer-events-none absolute left-0 top-0 h-[200%] w-[calc(100%+24px)] border-0 ${ready ? '' : 'opacity-0'}`}
            onLoad={onLoad} onError={onError} />
    );
}
