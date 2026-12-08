import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { NextResponse } from 'next/server';

const onlyDigits = value => String(value || '').replace(/\D/g, '');
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.govSub) return NextResponse.json({ error: 'Entre com sua conta gov.br para emitir.' }, { status: 401 });
  if (!process.env.NFSE_BRIDGE_URL || !process.env.NFSE_BRIDGE_TOKEN) return NextResponse.json({ error: 'A integração fiscal ainda não foi configurada. Nenhuma nota foi emitida.' }, { status: 503 });
  let data;
  try { data = await request.json(); } catch { return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 }); }
  const cnpj = onlyDigits(data.prestadorCnpj);
  const tomador = onlyDigits(data.tomadorDocumento);
  const valor = Number(data.valor);
  if (cnpj.length !== 14 || ![11, 14].includes(tomador.length) || !Number.isFinite(valor) || valor <= 0 || !String(data.descricao || '').trim() || !/^\d{7}$/.test(String(data.municipioIbge || '')) || !/^\d{6}$/.test(String(data.codigoServico || ''))) return NextResponse.json({ error: 'Revise CNPJ, CPF/CNPJ do tomador, município, código do serviço, descrição e valor.' }, { status: 400 });
  const base = process.env.NFSE_BRIDGE_URL.replace(/\/$/, '');
  if (!base.startsWith('https://')) return NextResponse.json({ error: 'A ponte fiscal deve usar HTTPS.' }, { status: 503 });
  try {
    const response = await fetch(`${base}/emitir`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.NFSE_BRIDGE_TOKEN}` }, body: JSON.stringify({ prestadorCnpj: cnpj, tomadorDocumento: tomador, tomadorNome: String(data.tomadorNome || '').trim(), municipioIbge: String(data.municipioIbge), codigoServico: String(data.codigoServico || '').trim(), descricao: String(data.descricao).trim(), valor, govSub: session.user.govSub }), cache: 'no-store', signal: AbortSignal.timeout(30000) });
    const result = await response.json();
    if (!response.ok) return NextResponse.json({ error: result.error || 'A emissão foi rejeitada pela integração fiscal.' }, { status: response.status });
    if (result.status !== 'autorizada' || !result.chaveAcesso || !result.xml) return NextResponse.json({ error: 'A integração não confirmou a autorização da NFS-e. Consulte o provedor antes de reenviar.' }, { status: 502 });
    return NextResponse.json({ status: 'autorizada', chaveAcesso: result.chaveAcesso, numero: result.numero || '', xml: result.xml, danfsePdfBase64: result.danfsePdfBase64 || null });
  } catch { return NextResponse.json({ error: 'Não foi possível confirmar a emissão. Consulte o provedor fiscal antes de reenviar.' }, { status: 502 }); }
}
