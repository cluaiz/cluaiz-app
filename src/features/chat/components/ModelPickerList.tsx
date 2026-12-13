import { ModelPickerList as ModelPickerListView, type ModelPickerListProps } from '@cluaiz/ui/chat';
import { useModelLogos } from './ChatModelLogo';

export type { PickerLocalModel, PickerCloudModel, PickerExtra } from '@cluaiz/ui/chat';

/**
 * The model list of the chat picker and the API explorer in the App: the @cluaiz/ui ModelPickerList (the same one
 * the component showcase draws) with the App's catalogue logos and families.
 */
export function ModelPickerList(props: Omit<ModelPickerListProps, 'logos'>) {
    const logos = useModelLogos();
    return <ModelPickerListView {...props} logos={logos} />;
}
