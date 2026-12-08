'use client';
import { useEffect, useState } from 'react';
import { signIn, signOut } from 'next-auth/react';
import codigosServico from '../data/codigos-servico.json';

const initial = { prestadorCnpj: '', municipioIbge: '', tomadorDocumento: '', tomadorNome: '', codigoServico: '', descricao: '', valor: '' };
const clean = value => String(value || '').replace(/\D/g, '');
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Home() {
  const [status, setStatus] = useState({ loginReady: false, emissionReady: false });
  const [user, setUser] = useState(null);
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('emitir');
  const [codeSearchOpen, setCodeSearchOpen] = useState(false);
  const [codeQuery, setCodeQuery] = useState('');
  const [consultaCnpj, setConsultaCnpj] = useState('');
  const [notas, setNotas] = useState([]);
  const [notasLoaded, setNotasLoaded] = useState(false);
  const [consulting, setConsulting] = useState(false);
  const [notasMessage, setNotasMessage] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelJustification, setCancelJustification] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const filteredCodes = codeQuery.trim() ? codigosServico.filter(item => (clean(codeQuery) && item.codigo.includes(clean(codeQuery))) || normalize(item.descricao).includes(normalize(codeQuery))).slice(0, 30) : codigosServico.slice(0, 12);
  useEffect(() => { fetch('/api/status').then(r => r.json()).then(data => { setStatus(data); if (data.loginReady) fetch('/api/auth/session').then(r => r.json()).then(s => setUser(s?.user || null)).catch(() => {}); }).catch(() => {}); }, []);
  const set = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  async function importarPdf(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true); setMessage(''); setResult(null);
    try {
      const body = new FormData(); body.append('file', file);
      const response = await fetch('/api/importar-pdf', { method: 'POST', body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao ler o PDF.');
      setForm(previous => ({ ...previous, ...Object.fromEntries(Object.entries(data.fields).filter(([, value]) => value !== '')) }));
      setMessage(data.warning);
      document.getElementById('formulario')?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) { setMessage(error.message); } finally { setImporting(false); event.target.value = ''; }
  }
  async function emitir(event) {
    event.preventDefault(); setBusy(true); setMessage(''); setResult(null);
    try {
      const response = await fetch('/api/emitir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao emitir.');
      setResult(data);
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  async function consultarNotas() {
    setConsulting(true); setNotasMessage(''); setNotasLoaded(false);
    try {
      const response = await fetch('/api/notas/consultar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prestadorCnpj: consultaCnpj }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha na consulta.');
      setNotas(data.notas); setNotasLoaded(true);
    } catch (error) { setNotasMessage(error.message); } finally { setConsulting(false); }
  }
  async function cancelarNota(event) {
    event.preventDefault(); if (!cancelTarget) return;
    setCancelling(true); setNotasMessage('');
    try {
      const response = await fetch('/api/notas/cancelar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prestadorCnpj: consultaCnpj, chaveAcesso: cancelTarget.chaveAcesso, motivo: cancelReason, justificativa: cancelJustification }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha no cancelamento.');
      setCancelTarget(null); setCancelReason(''); setCancelJustification('');
      setNotas(previous => previous.map(nota => nota.chaveAcesso === data.chaveAcesso ? { ...nota, status: 'cancelada' } : nota));
      setNotasMessage(`Cancelamento confirmado. Evento ${data.eventoId}.`);
    } catch (error) { setNotasMessage(error.message); } finally { setCancelling(false); }
  }
  function downloadXml(documento = result) {
    if (!documento?.xml) return;
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([documento.xml], { type: 'application/xml' })); link.download = `nfse-${documento.chaveAcesso}.xml`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function printDanfse(documento = result) {
    if (!documento?.danfsePdfBase64) return;
    const bytes = Uint8Array.from(atob(documento.danfsePdfBase64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); window.open(url, '_blank', 'noopener,noreferrer'); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return <main className="min-h-screen">
    <header className="no-print sticky top-0 z-20 border-b border-black/5 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a href="#inicio" className="flex items-center gap-2.5 font-semibold tracking-tight"><span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#1d1d1f] text-sm font-bold text-white">N</span><span>NFS-e Simples</span></a>
        <div className="flex items-center gap-3">{user ? <><span className="hidden max-w-40 truncate text-sm text-[#6e6e73] sm:block">{user.name}</span><button onClick={() => signOut({ callbackUrl: '/' })} className="rounded-full border border-[#d2d2d7] px-4 py-2 text-sm font-medium">Sair</button></> : status.loginReady ? <button onClick={() => signIn('govbr')} className="rounded-full bg-[#0071e3] px-4 py-2 text-sm font-semibold text-white">Entrar com gov.br</button> : <a href="https://www.nfse.gov.br/EmissorNacional" target="_blank" rel="noreferrer" className="rounded-full bg-[#0071e3] px-4 py-2 text-sm font-semibold text-white">Portal oficial</a>}</div>
      </div>
    </header>
    <section id="inicio" className="mx-auto max-w-6xl px-5 pb-9 pt-14 text-center sm:px-8 sm:pb-14 sm:pt-20">
      <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-[#d2d2d7] bg-white px-4 py-2 text-xs font-semibold text-[#424245]"><span className="h-1.5 w-1.5 rounded-full bg-[#0071e3]"/> Nota fiscal de serviço</div>
      <h1 className="mx-auto max-w-3xl text-[clamp(2.6rem,8vw,5.5rem)] font-semibold leading-[1.05] tracking-[-.055em]">Emitir NFS-e.<br/><span className="text-[#0071e3]">Do jeito simples.</span></h1>
      <p className="mx-auto mt-6 max-w-xl text-[17px] leading-7 text-[#6e6e73] sm:text-xl">Preencha os dados do serviço em um só lugar. Depois da autorização, baixe o XML e imprima o DANFSe.</p>
    </section>
    <nav aria-label="Seções da NFS-e" className="mx-auto flex max-w-6xl gap-2 px-4 pb-6 sm:px-8">
      <button onClick={() => setActiveTab('emitir')} aria-current={activeTab === 'emitir' ? 'page' : undefined} className={`min-h-12 flex-1 rounded-full px-5 text-sm font-semibold transition sm:flex-none ${activeTab === 'emitir' ? 'bg-[#1d1d1f] text-white' : 'bg-white text-[#424245] hover:bg-[#e8e8ed]'}`}>Nova nota</button>
      <button onClick={() => { setActiveTab('enviadas'); if (!consultaCnpj && form.prestadorCnpj) setConsultaCnpj(form.prestadorCnpj); }} aria-current={activeTab === 'enviadas' ? 'page' : undefined} className={`min-h-12 flex-1 rounded-full px-5 text-sm font-semibold transition sm:flex-none ${activeTab === 'enviadas' ? 'bg-[#1d1d1f] text-white' : 'bg-white text-[#424245] hover:bg-[#e8e8ed]'}`}>Consultar enviadas</button>
    </nav>
    <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start">
      {activeTab === 'emitir' ? <div id="formulario" className="card overflow-hidden scroll-mt-20">
        <div className="border-b border-[#e5e5e7] px-5 py-6 sm:px-9 sm:py-8"><div className="mb-2 text-xs font-semibold uppercase tracking-[.15em] text-[#0071e3]">Nova nota</div><h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dados da prestação</h2><p className="mt-2 text-sm leading-6 text-[#6e6e73]">Tenha em mãos os dados do prestador, tomador e serviço.</p><label className="mt-5 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-[#d2d2d7] px-5 text-sm font-semibold text-[#0071e3] hover:bg-[#f5f5f7]">{importing ? 'Lendo PDF...' : 'Importar PDF de outra NFS-e'}<input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={importarPdf} disabled={importing}/></label><p className="mt-2 text-xs leading-5 text-[#86868b]">Preenche um rascunho para revisão. Máximo: 5 MB.</p></div>
        <form onSubmit={emitir} className="space-y-8 px-5 py-7 sm:px-9 sm:py-9">
          <div><h3 className="mb-5 text-lg font-semibold">Prestador</h3><div className="grid gap-5 sm:grid-cols-2"><Field label="CNPJ do prestador" value={form.prestadorCnpj} onChange={v => set('prestadorCnpj', v)} placeholder="00.000.000/0000-00" inputMode="numeric" required maxLength={18}/><Field label="Código IBGE do município" value={form.municipioIbge} onChange={v => set('municipioIbge', v)} placeholder="7 dígitos" inputMode="numeric" required maxLength={7}/></div></div>
          <div className="border-t border-[#e5e5e7] pt-7"><h3 className="mb-5 text-lg font-semibold">Tomador</h3><div className="grid gap-5 sm:grid-cols-2"><Field label="CPF ou CNPJ" value={form.tomadorDocumento} onChange={v => set('tomadorDocumento', v)} placeholder="Somente números" inputMode="numeric" required maxLength={18}/><Field label="Nome ou razão social" value={form.tomadorNome} onChange={v => set('tomadorNome', v)} placeholder="Nome do cliente" required/></div></div>
          <div className="border-t border-[#e5e5e7] pt-7">
            <h3 className="mb-5 text-lg font-semibold">Serviço</h3>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><Field label="Código de tributação nacional" value={form.codigoServico} onChange={v => set('codigoServico', v)} placeholder="6 dígitos" inputMode="numeric" required maxLength={6}/><button type="button" onClick={() => setCodeSearchOpen(!codeSearchOpen)} className="mt-2 min-h-10 text-sm font-semibold text-[#0071e3]">{codeSearchOpen ? 'Fechar pesquisa' : 'Pesquisar códigos de serviço'}</button></div>
              <Field label="Valor do serviço (R$)" value={form.valor} onChange={v => set('valor', v)} placeholder="0,00" type="number" min="0.01" step="0.01" inputMode="decimal" required/>
            </div>
            {codeSearchOpen && <div className="mt-3 rounded-2xl border border-[#d2d2d7] bg-[#f5f5f7] p-3 sm:p-4"><label className="label" htmlFor="buscar-codigo">Buscar por número ou atividade</label><input id="buscar-codigo" className="field" value={codeQuery} onChange={e => setCodeQuery(e.target.value)} placeholder="Ex.: programação, pintura ou 010201"/><div className="mt-3 max-h-64 space-y-1 overflow-y-auto" role="listbox" aria-label="Códigos de tributação nacional">{filteredCodes.length ? filteredCodes.map(item => <button key={item.codigo} type="button" role="option" aria-selected={form.codigoServico === item.codigo} onClick={() => { set('codigoServico', item.codigo); setCodeSearchOpen(false); }} className="flex w-full gap-3 rounded-xl bg-white px-3 py-3 text-left text-sm leading-5 hover:bg-[#e8f2ff]"><span className="shrink-0 font-semibold text-[#0071e3]">{item.codigo}</span><span>{item.descricao}</span></button>) : <p className="p-3 text-sm text-[#6e6e73]">Nenhum código encontrado.</p>}</div><p className="mt-3 text-xs leading-5 text-[#6e6e73]">Lista nacional de referência. Confirme a disponibilidade e os parâmetros do seu município antes de emitir.</p></div>}
            <label className="mt-5 block"><span className="label">Descrição do serviço prestado</span><textarea className="field min-h-28 resize-y" value={form.descricao} onChange={e => set('descricao', e.target.value)} placeholder="Descreva o serviço prestado" required/></label>
          </div>
          {message && <p role="alert" className="rounded-2xl bg-[#fff3f1] px-4 py-3 text-sm leading-6 text-[#b42318]">{message}</p>}
          <div className="border-t border-[#e5e5e7] pt-7"><button disabled={busy || !user || !status.emissionReady} className="w-full rounded-full bg-[#0071e3] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:bg-[#b8b8bd] sm:w-auto sm:min-w-52">{busy ? 'Enviando...' : 'Emitir NFS-e'}</button><p className="mt-4 text-sm leading-6 text-[#6e6e73]">{!status.loginReady ? 'O login gov.br precisa ser habilitado para emitir aqui.' : !user ? 'Entre com gov.br para continuar.' : !status.emissionReady ? 'A integração fiscal precisa ser configurada para emitir aqui.' : 'A emissão só é concluída após autorização fiscal.'}</p></div>
        </form>
      </div> : <div className="card overflow-hidden">
        <div className="border-b border-[#e5e5e7] px-5 py-6 sm:px-9 sm:py-8"><div className="mb-2 text-xs font-semibold uppercase tracking-[.15em] text-[#0071e3]">Minhas notas</div><h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Notas enviadas</h2><p className="mt-2 text-sm leading-6 text-[#6e6e73]">Consulte o retorno da integração fiscal e cancele uma nota quando permitido.</p></div>
        <div className="px-5 py-7 sm:px-9 sm:py-9"><div className="flex flex-col gap-3 sm:flex-row sm:items-end"><div className="flex-1"><Field label="CNPJ do prestador" value={consultaCnpj} onChange={setConsultaCnpj} placeholder="00.000.000/0000-00" inputMode="numeric" maxLength={18}/></div><button onClick={consultarNotas} disabled={consulting || !user || !status.emissionReady || clean(consultaCnpj).length !== 14} className="min-h-12 rounded-full bg-[#0071e3] px-6 font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#b8b8bd]">{consulting ? 'Consultando...' : 'Consultar notas'}</button></div>
          {notasMessage && <p role="status" className="mt-5 rounded-2xl bg-[#f5f5f7] px-4 py-3 text-sm leading-6">{notasMessage}</p>}
          {(!user || !status.emissionReady) && <div className="mt-7 rounded-2xl bg-[#f5f5f7] p-5 text-sm leading-6 text-[#6e6e73]">A consulta e o cancelamento neste site estarão disponíveis após configurar o login gov.br e a integração fiscal. Por enquanto, consulte suas notas no <a href="https://www.nfse.gov.br/EmissorNacional" target="_blank" rel="noreferrer" className="font-semibold text-[#0071e3] underline">Emissor Nacional</a>.</div>}
          {notasLoaded && !notas.length && <p className="mt-8 text-center text-sm text-[#6e6e73]">Nenhuma nota encontrada para este CNPJ.</p>}
          {notas.length > 0 && <div className="mt-7 space-y-3">{notas.map(nota => <article key={nota.chaveAcesso} className="rounded-2xl border border-[#e5e5e7] p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#86868b]">NFS-e {nota.numero || 'sem número'}</p><h3 className="mt-1 font-semibold">{nota.tomadorNome || 'Tomador não informado'}</h3></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${nota.status === 'cancelada' ? 'bg-[#f5f5f7] text-[#6e6e73]' : nota.status === 'autorizada' ? 'bg-[#e8f7ed] text-[#138a36]' : 'bg-[#fff5e8] text-[#9a6700]'}`}>{nota.status}</span></div><p className="mt-3 break-all text-xs text-[#6e6e73]">Chave: {nota.chaveAcesso}</p><div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="mr-auto text-[#6e6e73]">{nota.dataEmissao ? new Date(nota.dataEmissao).toLocaleDateString('pt-BR') : 'Data não informada'} · {nota.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>{nota.xml && <button onClick={() => downloadXml(nota)} className="rounded-full border border-[#d2d2d7] px-3 py-2 font-semibold">XML</button>}{nota.danfsePdfBase64 && <button onClick={() => printDanfse(nota)} className="rounded-full border border-[#d2d2d7] px-3 py-2 font-semibold">Imprimir</button>}{nota.status === 'autorizada' && <button onClick={() => { setNotasMessage(''); setCancelTarget(nota); }} className="rounded-full border border-[#f3d1cd] px-3 py-2 font-semibold text-[#b42318]">Cancelar</button>}</div></article>)}</div>}
        </div>
      </div>}
      <aside className="space-y-5"><div className="card p-6 sm:p-7"><div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e8f2ff] text-[#0071e3]"><FileIcon/></div><h3 className="text-lg font-semibold">Tudo em um lugar.</h3><p className="mt-2 text-sm leading-6 text-[#6e6e73]">Emita, salve o XML autorizado e abra o DANFSe para impressão.</p></div><div className="rounded-[28px] bg-[#1d1d1f] p-6 text-white sm:p-7"><h3 className="text-lg font-semibold">Precisa emitir agora?</h3><p className="mt-2 text-sm leading-6 text-white/70">Enquanto a integração deste site não estiver ativa, use o Emissor Nacional oficial.</p><a href="https://www.nfse.gov.br/EmissorNacional" target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1d1d1f]">Abrir Emissor Nacional</a></div><p className="px-2 text-xs leading-5 text-[#86868b]">Site independente. A autorização da nota é feita pela integração fiscal e não pelo visual desta página.</p></aside>
    </section>
    {result && <div role="dialog" aria-modal="true" aria-label="NFS-e autorizada" className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5"><div className="w-full max-w-lg rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-9"><div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f7ed] text-[#138a36]">✓</div><h2 className="text-2xl font-semibold">NFS-e autorizada</h2><p className="mt-2 break-all text-sm leading-6 text-[#6e6e73]">Chave de acesso: {result.chaveAcesso}</p><div className="mt-7 grid gap-3 sm:grid-cols-2"><button onClick={() => downloadXml()} className="rounded-full border border-[#d2d2d7] px-5 py-3 font-semibold">Baixar XML</button><button onClick={() => printDanfse()} disabled={!result.danfsePdfBase64} className="rounded-full bg-[#0071e3] px-5 py-3 font-semibold text-white disabled:bg-[#b8b8bd]">Imprimir DANFSe</button></div>{!result.danfsePdfBase64 && <p className="mt-3 text-sm text-[#6e6e73]">O provedor ainda não entregou o PDF do DANFSe.</p>}<button onClick={() => setResult(null)} className="mt-6 text-sm font-semibold text-[#0071e3]">Fechar</button></div></div>}
    {cancelTarget && <div role="dialog" aria-modal="true" aria-label="Cancelar NFS-e" className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5"><form onSubmit={cancelarNota} className="w-full max-w-lg rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-9"><h2 className="text-2xl font-semibold">Cancelar NFS-e</h2><p className="mt-2 break-all text-sm leading-6 text-[#6e6e73]">Nota {cancelTarget.numero || 'sem número'} · {cancelTarget.chaveAcesso}</p><p className="mt-3 text-sm leading-6 text-[#6e6e73]">O cancelamento depende das regras do município e só será concluído após confirmação fiscal.</p><label className="mt-6 block"><span className="label">Motivo</span><select value={cancelReason} onChange={e => setCancelReason(e.target.value)} className="field" required><option value="">Selecione o motivo</option><option value="erro_emissao">Erro na emissão</option><option value="servico_nao_prestado">Serviço não prestado</option><option value="outros">Outro motivo</option></select></label><label className="mt-5 block"><span className="label">Justificativa</span><textarea value={cancelJustification} onChange={e => setCancelJustification(e.target.value)} className="field min-h-28" minLength={15} maxLength={500} required placeholder="Explique por que a nota precisa ser cancelada"/></label><p className="mt-2 text-xs text-[#86868b]">Mínimo de 15 caracteres.</p>{notasMessage && <p role="alert" className="mt-4 rounded-2xl bg-[#fff3f1] px-4 py-3 text-sm text-[#b42318]">{notasMessage}</p>}<div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={() => { setCancelTarget(null); setNotasMessage(''); }} disabled={cancelling} className="rounded-full border border-[#d2d2d7] px-6 py-3 font-semibold">Voltar</button><button type="submit" disabled={cancelling} className="rounded-full bg-[#b42318] px-6 py-3 font-semibold text-white disabled:opacity-50">{cancelling ? 'Aguardando confirmação...' : 'Confirmar cancelamento'}</button></div></form></div>}
    <footer className="border-t border-[#e5e5e7] bg-white px-5 py-7 text-center text-xs text-[#86868b]">NFS-e Simples · Consulte as regras fiscais aplicáveis ao seu serviço.</footer>
  </main>;
}

function Field({ label, value, onChange, placeholder, ...props }) { return <label className="block"><span className="label">{label}</span><input className="field" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} {...props}/></label>; }
function FileIcon() { return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>; }
