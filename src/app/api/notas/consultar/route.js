import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth';
import { fiscalBridgeReady, callFiscalBridge } from '../../../../lib/fiscal-bridge';
import { NextResponse } from 'next/server';

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.govSub) return NextResponse.json({ error: 'Entre com gov.br para consultar suas notas.' }, { status: 401 });
  if (!fiscalBridgeReady()) return NextResponse.json({ error: 'A integração fiscal ainda não foi configurada. Consulte suas notas no Emissor Nacional.' }, { status: 503 });
  let data;
  try { data = await request.json(); } catch { return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 }); }
  const prestadorCnpj = String(data.prestadorCnpj || '').replace(/\D/g, '');
  if (prestadorCnpj.length !== 14) return NextResponse.json({ error: 'Informe o CNPJ do prestador com 14 dígitos.' }, { status: 400 });
  try {
    const result = await callFiscalBridge('consultar', { prestadorCnpj, govSub: session.user.govSub });
    if (!Array.isArray(result.notas)) return NextResponse.json({ error: 'A integração fiscal não retornou uma lista válida.' }, { status: 502 });
    const notas = result.notas.slice(0, 100).map(nota => ({ chaveAcesso: String(nota.chaveAcesso || ''), numero: String(nota.numero || ''), dataEmissao: String(nota.dataEmissao || ''), tomadorNome: String(nota.tomadorNome || ''), valor: Number(nota.valor) || 0, status: String(nota.status || 'desconhecida'), xml: typeof nota.xml === 'string' ? nota.xml : null, danfsePdfBase64: typeof nota.danfsePdfBase64 === 'string' ? nota.danfsePdfBase64 : null })).filter(nota => /^\d{50}$/.test(nota.chaveAcesso));
    return NextResponse.json({ notas });
  } catch (error) { return NextResponse.json({ error: error.message || 'Não foi possível consultar as notas.' }, { status: error.status || 502 }); }
}
