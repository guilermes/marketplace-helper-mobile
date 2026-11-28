declare module 'js-aruco2' {
  type Marker = {
    id: number;
    corners: { x: number; y: number }[];
  };

  const aruco: {
    AR: {
      DICTIONARIES?: Record<string, unknown>;
      Detector: new (options: { dictionaryName: string; maxHammingDistance: number }) => {
        detect(image: { width: number; height: number; data: Uint8Array | Uint8ClampedArray }): Marker[];
      };
    };
  };
  export default aruco;
}

declare module 'jpeg-js' {
  export type DecodedImage = {
    width: number;
    height: number;
    data: Uint8Array;
  };

  export function decode(
    data: Uint8Array,
    options?: {
      useTArray?: boolean;
      maxResolutionInMP?: number;
      maxMemoryUsageInMB?: number;
    },
  ): DecodedImage;
}
