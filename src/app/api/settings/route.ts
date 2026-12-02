import { NextRequest, NextResponse } from 'next/server';
import { defaultSettings, readSettings, writeSettings } from '@/lib/settingsStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = readSettings();
    return NextResponse.json(
      { success: true, settings },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Erreur lecture settings:', error);
    return NextResponse.json(
      { success: true, settings: defaultSettings },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const updated = writeSettings(body);

    return NextResponse.json(
      { success: true, settings: updated },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erreur lors de la sauvegarde';
    console.error('Erreur sauvegarde settings:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
