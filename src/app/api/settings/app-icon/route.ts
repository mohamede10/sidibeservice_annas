import { NextRequest } from 'next/server';
import { buildAppIconResponse } from '@/lib/appIconResponse';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const size = Number(searchParams.get('size') || '512');
  return buildAppIconResponse(size, searchParams.get('v'));
}
