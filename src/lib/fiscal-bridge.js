export function fiscalBridgeReady() {
  return Boolean(process.env.NFSE_BRIDGE_URL && process.env.NFSE_BRIDGE_TOKEN && /^https:\/\//.test(process.env.NFSE_BRIDGE_URL));
}

export async function callFiscalBridge(path, data) {
  const base = process.env.NFSE_BRIDGE_URL.replace(/\/$/, '');
  const response = await fetch(`${base}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.NFSE_BRIDGE_TOKEN}` },
    body: JSON.stringify(data), cache: 'no-store', signal: AbortSignal.timeout(30000)
  });
  let result;
  try { result = await response.json(); } catch { throw new Error('A integração fiscal retornou uma resposta inválida.'); }
  if (!response.ok) {
    const error = new Error(typeof result.error === 'string' ? result.error : 'A integração fiscal rejeitou a operação.');
    error.status = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw error;
  }
  return result;
}
