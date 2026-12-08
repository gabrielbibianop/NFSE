'use client';
import { useEffect, useState } from 'react';
import { signIn, signOut } from 'next-auth/react';

const initial = { prestadorCnpj: '', municipioIbge: '', tomadorDocumento: '', tomadorNome: '', codigoServico: '', descricao: '', valor: '' };
const clean = value => String(value || '').replace(/\D/g, '');

export default function Home() {
  const [status, setStatus] = useState({ loginReady: false, emissionReady: false });
  const [user, setUser] = useState(null);
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState(null);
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
  function downloadXml() {
    if (!result?.xml) return;
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([result.xml], { type: 'application/xml' })); link.download = `nfse-${result.chaveAcesso}.xml`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function printDanfse() {
    if (!result?.danfsePdfBase64) return;
    const bytes = Uint8Array.from(atob(result.danfsePdfBase64), char => char.charCodeAt(0));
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
    <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start">
      <div id="formulario" className="card overflow-hidden scroll-mt-20">
        <div className="border-b border-[#e5e5e7] px-5 py-6 sm:px-9 sm:py-8"><div className="mb-2 text-xs font-semibold uppercase tracking-[.15em] text-[#0071e3]">Nova nota</div><h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dados da prestação</h2><p className="mt-2 text-sm leading-6 text-[#6e6e73]">Tenha em mãos os dados do prestador, tomador e serviço.</p><label className="mt-5 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-[#d2d2d7] px-5 text-sm font-semibold text-[#0071e3] hover:bg-[#f5f5f7]">{importing ? 'Lendo PDF...' : 'Importar PDF de outra NFS-e'}<input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={importarPdf} disabled={importing}/></label><p className="mt-2 text-xs leading-5 text-[#86868b]">Preenche um rascunho para revisão. Máximo: 5 MB.</p></div>
        <form onSubmit={emitir} className="space-y-8 px-5 py-7 sm:px-9 sm:py-9">
          <div><h3 className="mb-5 text-lg font-semibold">Prestador</h3><div className="grid gap-5 sm:grid-cols-2"><Field label="CNPJ do prestador" value={form.prestadorCnpj} onChange={v => set('prestadorCnpj', v)} placeholder="00.000.000/0000-00" inputMode="numeric" required maxLength={18}/><Field label="Código IBGE do município" value={form.municipioIbge} onChange={v => set('municipioIbge', v)} placeholder="7 dígitos" inputMode="numeric" required maxLength={7}/></div></div>
          <div className="border-t border-[#e5e5e7] pt-7"><h3 className="mb-5 text-lg font-semibold">Tomador</h3><div className="grid gap-5 sm:grid-cols-2"><Field label="CPF ou CNPJ" value={form.tomadorDocumento} onChange={v => set('tomadorDocumento', v)} placeholder="Somente números" inputMode="numeric" required maxLength={18}/><Field label="Nome ou razão social" value={form.tomadorNome} onChange={v => set('tomadorNome', v)} placeholder="Nome do cliente" required/></div></div>
          <div className="border-t border-[#e5e5e7] pt-7"><h3 className="mb-5 text-lg font-semibold">Serviço</h3><div className="grid gap-5 sm:grid-cols-2"><Field label="Código do serviço" value={form.codigoServico} onChange={v => set('codigoServico', v)} placeholder="Conforme município" required/><Field label="Valor do serviço (R$)" value={form.valor} onChange={v => set('valor', v)} placeholder="0,00" type="number" min="0.01" step="0.01" inputMode="decimal" required/></div><label className="mt-5 block"><span className="label">Descrição do serviço</span><textarea className="field min-h-28 resize-y" value={form.descricao} onChange={e => set('descricao', e.target.value)} placeholder="Descreva o serviço prestado" required/></label></div>
          {message && <p role="alert" className="rounded-2xl bg-[#fff3f1] px-4 py-3 text-sm leading-6 text-[#b42318]">{message}</p>}
          <div className="border-t border-[#e5e5e7] pt-7"><button disabled={busy || !user || !status.emissionReady} className="w-full rounded-full bg-[#0071e3] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:bg-[#b8b8bd] sm:w-auto sm:min-w-52">{busy ? 'Enviando...' : 'Emitir NFS-e'}</button><p className="mt-4 text-sm leading-6 text-[#6e6e73]">{!status.loginReady ? 'O login gov.br precisa ser habilitado para emitir aqui.' : !user ? 'Entre com gov.br para continuar.' : !status.emissionReady ? 'A integração fiscal precisa ser configurada para emitir aqui.' : 'A emissão só é concluída após autorização fiscal.'}</p></div>
        </form>
      </div>
      <aside className="space-y-5"><div className="card p-6 sm:p-7"><div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e8f2ff] text-[#0071e3]"><FileIcon/></div><h3 className="text-lg font-semibold">Tudo em um lugar.</h3><p className="mt-2 text-sm leading-6 text-[#6e6e73]">Emita, salve o XML autorizado e abra o DANFSe para impressão.</p></div><div className="rounded-[28px] bg-[#1d1d1f] p-6 text-white sm:p-7"><h3 className="text-lg font-semibold">Precisa emitir agora?</h3><p className="mt-2 text-sm leading-6 text-white/70">Enquanto a integração deste site não estiver ativa, use o Emissor Nacional oficial.</p><a href="https://www.nfse.gov.br/EmissorNacional" target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1d1d1f]">Abrir Emissor Nacional</a></div><p className="px-2 text-xs leading-5 text-[#86868b]">Site independente. A autorização da nota é feita pela integração fiscal e não pelo visual desta página.</p></aside>
    </section>
    {result && <div role="dialog" aria-modal="true" aria-label="NFS-e autorizada" className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5"><div className="w-full max-w-lg rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-9"><div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f7ed] text-[#138a36]">✓</div><h2 className="text-2xl font-semibold">NFS-e autorizada</h2><p className="mt-2 break-all text-sm leading-6 text-[#6e6e73]">Chave de acesso: {result.chaveAcesso}</p><div className="mt-7 grid gap-3 sm:grid-cols-2"><button onClick={downloadXml} className="rounded-full border border-[#d2d2d7] px-5 py-3 font-semibold">Baixar XML</button><button onClick={printDanfse} disabled={!result.danfsePdfBase64} className="rounded-full bg-[#0071e3] px-5 py-3 font-semibold text-white disabled:bg-[#b8b8bd]">Imprimir DANFSe</button></div>{!result.danfsePdfBase64 && <p className="mt-3 text-sm text-[#6e6e73]">O provedor ainda não entregou o PDF do DANFSe.</p>}<button onClick={() => setResult(null)} className="mt-6 text-sm font-semibold text-[#0071e3]">Fechar</button></div></div>}
    <footer className="border-t border-[#e5e5e7] bg-white px-5 py-7 text-center text-xs text-[#86868b]">NFS-e Simples · Consulte as regras fiscais aplicáveis ao seu serviço.</footer>
  </main>;
}

function Field({ label, value, onChange, placeholder, ...props }) { return <label className="block"><span className="label">{label}</span><input className="field" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} {...props}/></label>; }
function FileIcon() { return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>; }
