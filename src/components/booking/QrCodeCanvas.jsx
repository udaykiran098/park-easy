import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

export function QrCodeCanvas({ value, size = 148 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    QRCode.toCanvas(canvasRef.current, String(value), {
      width: size,
      margin: 1,
      color: {
        dark: '#14281D',
        light: '#FFFFFF',
      },
    }).catch(() => {});
  }, [value, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="rounded-xl border border-surface-border bg-white p-1.5"
      aria-label={`QR code for booking ${value}`}
    />
  );
}
