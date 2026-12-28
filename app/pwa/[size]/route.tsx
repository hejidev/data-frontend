import { ImageResponse } from 'next/og';
import { getSiteSettings } from '@/lib/server-api';

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const px = size === '192' ? 192 : 512;
  const { siteName } = await getSiteSettings();
  const letter = (siteName.trim()[0] || 'N').toUpperCase();

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)',
          color: 'white',
          fontSize: px * 0.55,
          fontWeight: 800,
        }}
      >
        {letter}
      </div>
    ),
    { width: px, height: px }
  );
}