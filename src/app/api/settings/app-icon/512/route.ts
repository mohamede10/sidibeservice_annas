import { NextRequest } from 'next/server';
import { buildAppIconResponse } from '@/lib/appIconResponse';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  return buildAppIconResponse(512, searchParams.get('v'));
}