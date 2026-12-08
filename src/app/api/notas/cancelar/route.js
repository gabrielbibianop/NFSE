import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth';
import { fiscalBridgeReady, callFiscalBridge } from '../../../../lib/fiscal-bridge';
import { NextResponse } from 'next/server';

const motivos = new Set(['erro_emissao', 'servico_nao_prestado', 'outros']);
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.govSub) return NextResponse.json({ error: 'Entre com gov.br para cancelar uma nota.' }, { status: 401 });
  if (!fiscalBridgeReady()) return NextResponse.json({ error: 'A integração fiscal ainda não foi configurada. Faça o cancelamento no Emissor Nacional.' }, { status: 503 });
  let data;
  try { data = await request.json(); } catch { return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 }); }
  const prestadorCnpj = String(data.prestadorCnpj || '').replace(/\D/g, '');
  const chaveAcesso = String(data.chaveAcesso || '').replace(/\D/g, '');
  const motivo = String(data.motivo || '');
  const justificativa = String(data.justificativa || '').trim();
  if (prestadorCnpj.length !== 14 || !/^\d{50}$/.test(chaveAcesso) || !motivos.has(motivo) || justificativa.length < 15 || justificativa.length > 500) return NextResponse.json({ error: 'Revise o CNPJ, a chave, o motivo e a justificativa (15 a 500 caracteres).' }, { status: 400 });
  try {
    const result = await callFiscalBridge('cancelar', { prestadorCnpj, chaveAcesso, motivo, justificativa, govSub: session.user.govSub });
    if (result.status !== 'cancelada' || !result.eventoId) return NextResponse.json({ error: 'A integração não confirmou o cancelamento. Consulte a nota antes de tentar novamente.' }, { status: 502 });
    return NextResponse.json({ status: 'cancelada', eventoId: String(result.eventoId), chaveAcesso });
  } catch (error) { return NextResponse.json({ error: error.message || 'Não foi possível confirmar o cancelamento. Consulte a nota antes de tentar novamente.' }, { status: error.status || 502 }); }
}
