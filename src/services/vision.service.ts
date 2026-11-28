import aruco from 'js-aruco2';
import type { NormalizedPoint } from '../types/measurement';

const { AR } = aruco;

export const ARUCO_MARKER_ID = 0;
export const ARUCO_DICTIONARY = 'ARUCO';
const FAST_DETECTION_DIMENSION = 720;
const DETAILED_DETECTION_DIMENSION = 1440;

export type ArucoDetection = {
  id: number;
  corners: NormalizedPoint[];
};

type ArucoImageData = {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
};

function downscaleRgba(
  width: number,
  height: number,
  rgba: Uint8Array,
  maxSide: number,
): ArucoImageData {
  const largestSide = Math.max(width, height);
  if (largestSide <= maxSide) {
    return { width, height, data: rgba };
  }

  const scale = maxSide / largestSide;
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const resized = new Uint8Array(targetWidth * targetHeight * 4);

  for (let y = 0; y < targetHeight; y += 1) {
    const srcY = Math.min(height - 1, Math.floor(y / scale));
    const srcRowOffset = srcY * width * 4;
    const dstRowOffset = y * targetWidth * 4;

    for (let x = 0; x < targetWidth; x += 1) {
      const srcX = Math.min(width - 1, Math.floor(x / scale));
      const srcIdx = srcRowOffset + srcX * 4;
      const dstIdx = dstRowOffset + x * 4;

      resized[dstIdx] = rgba[srcIdx];
      resized[dstIdx + 1] = rgba[srcIdx + 1];
      resized[dstIdx + 2] = rgba[srcIdx + 2];
      resized[dstIdx + 3] = rgba[srcIdx + 3];
    }
  }

  return {
    width: targetWidth,
    height: targetHeight,
    data: resized,
  };
}

export async function detectArucoMarker(
  width: number,
  height: number,
  rgba: Uint8Array,
): Promise<ArucoDetection> {
  if (typeof AR?.Detector !== 'function') {
    throw new Error(
      'Não foi possível inicializar o detector ArUco. Verifique a instalação do js-aruco2.',
    );
  }

  if (AR.DICTIONARIES && !(ARUCO_DICTIONARY in AR.DICTIONARIES)) {
    throw new Error(
      `Dicionário "${ARUCO_DICTIONARY}" não existe no js-aruco2. Disponíveis: ${Object.keys(
        AR.DICTIONARIES,
      ).join(', ')}`,
    );
  }

  const detector = new AR.Detector({
    dictionaryName: ARUCO_DICTIONARY,
    maxHammingDistance: 2,
  });

  const sizes = [FAST_DETECTION_DIMENSION];
  if (Math.max(width, height) > FAST_DETECTION_DIMENSION) {
    sizes.push(DETAILED_DETECTION_DIMENSION);
  }

  const otherIds = new Set<number>();
  // Se o marcador ficou pequeno na primeira análise, uma imagem maior preserva mais detalhes.
  for (const size of sizes) {
    const sample = downscaleRgba(width, height, rgba, size);
    const markers = detector.detect(sample);
    for (const marker of markers) {
      if (marker.id === ARUCO_MARKER_ID) {
        return {
          id: marker.id,
          corners: marker.corners.map(({ x, y }) => ({ x: x / sample.width, y: y / sample.height })),
        };
      }
      otherIds.add(marker.id);
    }
  }

  if (otherIds.size > 0) {
    throw new Error(
      `IDs ArUco encontrados: ${[...otherIds].join(', ')}. Use o marcador ID ${ARUCO_MARKER_ID} do dicionário ${ARUCO_DICTIONARY} fornecido com o app.`,
    );
  }

  throw new Error(
    `Não encontrei o marcador ArUco ID ${ARUCO_MARKER_ID}. Aproxime a câmera e mantenha os quatro cantos da caixa e a margem branca do marcador visíveis.`,
  );
}
