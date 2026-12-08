import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
const digits = value => String(value || '').replace(/\D/g, '');
function nextLine(text, label) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const index = lines.findIndex(line => line.toLowerCase().includes(label));
  return index >= 0 ? lines[index + 1] || '' : '';
}
export async function POST(request) {
  const form = await request.formData();
  const file = form.get('file');
  if (!file || !(file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) || file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Escolha um PDF de até 5 MB.' }, { status: 400 });
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.subarray(0, 5).toString() !== '%PDF-') return NextResponse.json({ error: 'O arquivo não é um PDF válido.' }, { status: 400 });
  try {
    const pdf = (await import('pdf-parse')).default;
    const parsed = await pdf(buffer);
    const text = parsed.text || '';
    if (!text.trim()) return NextResponse.json({ error: 'Não foi possível ler texto do PDF. Arquivos digitalizados precisam de OCR.' }, { status: 422 });
    const ids = [...text.matchAll(/\b(?:\d{2}[. ]?\d{3}[. ]?\d{3}[/ ]?\d{4}[- ]?\d{2}|\d{3}[. ]?\d{3}[. ]?\d{3}[- ]?\d{2})\b/g)].map(match => digits(match[0]));
    const unique = [...new Set(ids)];
    const valueMatch = text.match(/(?:valor\s+(?:total\s+)?(?:do\s+)?servi[cç]o|valor\s+l[ií]quido|valor\s+da\s+nota)[\s:]*R?\$?\s*([\d.]+,\d{2})/i);
    const description = nextLine(text, 'descrição do serviço') || nextLine(text, 'discriminação dos serviços');
    return NextResponse.json({ fields: { prestadorCnpj: unique.find(id => id.length === 14) || '', tomadorDocumento: unique.find(id => id !== unique.find(x => x.length === 14)) || '', tomadorNome: '', municipioIbge: '', codigoServico: '', descricao: description.slice(0, 500), valor: valueMatch ? valueMatch[1].replace(/\./g, '').replace(',', '.') : '' }, warning: 'Confira todos os campos. O formato de PDFs varia e alguns dados não são extraídos automaticamente.' });
  } catch { return NextResponse.json({ error: 'Não foi possível ler este PDF. Confira se ele contém texto selecionável.' }, { status: 422 }); }
}
