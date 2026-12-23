import type {
  NimiModelPillIntrinsicProps,
  NimiShellIntrinsicProps,
} from '@nimiplatform/app-shell';
import type { WardrowbeHostBridge } from './wardrobe/types';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'nimi-shell': NimiShellIntrinsicProps;
      'nimi-model-pill': NimiModelPillIntrinsicProps;
    }
  }
}

declare global {
  interface Window {
    wardrowbeNimiHost?: WardrowbeHostBridge;
  }
}

export {};
