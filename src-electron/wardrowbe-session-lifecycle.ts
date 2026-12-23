export interface WardrowbeSessionLifecycleOptions {
  readonly onClearCredentials?: () => Promise<void> | void;
  readonly resetRenderer: () => void;
}

export interface WardrowbeSessionLifecycleController {
  readonly onSessionInvalidated: () => void;
}

export function createWardrowbeSessionLifecycleHandlers(
  options: WardrowbeSessionLifecycleOptions,
): WardrowbeSessionLifecycleController {
  return {
    onSessionInvalidated(): void {
      void Promise.resolve(options.onClearCredentials?.()).finally(() => {
        options.resetRenderer();
      });
    },
  };
}
