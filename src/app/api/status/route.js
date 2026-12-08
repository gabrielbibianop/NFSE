import { NextResponse } from 'next/server';
export async function GET() { return NextResponse.json({ loginReady: !!(process.env.GOVBR_CLIENT_ID && process.env.GOVBR_CLIENT_SECRET && process.env.NEXTAUTH_SECRET), emissionReady: !!(process.env.NFSE_BRIDGE_URL && process.env.NFSE_BRIDGE_TOKEN) }); }
