import { useMemo } from 'react';
import { encode } from 'uqr';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  label?: string;
}

/**
 * 100% offline inline SVG QR code rendered directly from uqr matrix data.
 */
export function QrCodeSvg({ value, size = 220, label = 'Co-Pilot Sync QR Code' }: QrCodeSvgProps) {
  const { pathData, matrixSize } = useMemo(() => {
    const qr = encode(value, { ecc: 'M', border: 2 });
    const parts: string[] = [];
    for (let y = 0; y < qr.size; y++) {
      const row = qr.data[y];
      for (let x = 0; x < qr.size; x++) {
        if (row[x]) {
          parts.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }
    return { pathData: parts.join(''), matrixSize: qr.size };
  }, [value]);

  return (
    <div className="qr-frame" role="img" aria-label={label}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${matrixSize} ${matrixSize}`}
        shapeRendering="crispEdges"
        className="qr-svg"
      >
        <rect width={matrixSize} height={matrixSize} fill="#ffffff" />
        <path d={pathData} fill="#090C10" />
      </svg>
    </div>
  );
}
