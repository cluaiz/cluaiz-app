import { ipc, isTauri } from '../../client';
import { NATIVE_COMMANDS } from './native.endpoints';
import { dialogApi } from '../dialog';

export const nativeApi = {
  isDesktop: (): boolean => isTauri(),

  bootEngine: async (): Promise<boolean> => {
    await ipc.invoke<string>(NATIVE_COMMANDS.BOOT_ENGINE);
    return true;
  },

  updateEngineSettings: async (settings: Record<string, any>): Promise<boolean> => {
    await ipc.invoke<string>(NATIVE_COMMANDS.UPDATE_SETTINGS, { payload: settings });
    return true;
  },

  getSessionToken: async (): Promise<string | null> => {
    return (await ipc.invoke<string | null>(NATIVE_COMMANDS.GET_SESSION_TOKEN)) ?? null;
  },

  /**
   * Address of the closed frame for pages of a model. Null in a browser; a failed call is an error, because the App has the frame.
   */
  pageFrameAddress: async (): Promise<string | null> => {
    if (!isTauri()) return null;
    return ipc.invoke<string>(NATIVE_COMMANDS.PAGE_FRAME_ADDRESS);
  },

  /**
   * Delegates folder picking to the dedicated dialogApi domain
   */
  pickFolder: async (): Promise<string | null> => {
    return dialogApi.pickFolder();
  },
};
