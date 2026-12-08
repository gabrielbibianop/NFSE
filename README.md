# NFS-e Simples

Site responsivo em Node.js (Next.js) e Tailwind CSS para emissão de NFS-e. O formulário foi pensado primeiro para celular (incluindo iPhone 14, 390 px) e se adapta ao desktop.

É possível importar um PDF de NFS-e com texto selecionável para preencher parcialmente um novo rascunho. O PDF é processado em memória e não fica salvo no servidor. Os campos devem ser revisados antes da emissão; PDFs digitalizados exigem OCR e não são suportados.

A pesquisa de códigos usa uma cópia da [lista nacional de códigos de tributação](https://www.gov.br/nfse/pt-br/mei-e-demais-empresas/codigos-de-tributacao-nacional-nbs), consultada em 08/12/2026 (335 códigos). Ela é uma referência de busca, não substitui a validação dos parâmetros do município e das regras da atividade.

## Executar

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Configuração necessária para emissão real

1. Solicite e configure `GOVBR_CLIENT_ID` e `GOVBR_CLIENT_SECRET` para o Login Único gov.br. Cadastre `https://SEU-DOMINIO/api/auth/callback/govbr` como URL de retorno. Defina `NEXTAUTH_URL` e um `NEXTAUTH_SECRET` forte.
2. Configure `NFSE_BRIDGE_URL` e `NFSE_BRIDGE_TOKEN` para uma ponte fiscal própria ou de fornecedor, por HTTPS. A ponte precisa ter o certificado do prestador, montar e assinar a DPS conforme o leiaute nacional vigente, transmitir à SEFIN Nacional, consultar resultados incertos e gerar o DANFSe a partir do XML autorizado conforme NT 008/2026.
3. Contrato da ponte: `POST /emitir` recebe JSON com `prestadorCnpj`, `tomadorDocumento`, `tomadorNome`, `municipioIbge`, `codigoServico`, `descricao`, `valor` e `govSub`. Deve responder somente após autorização com `{ "status": "autorizada", "chaveAcesso": "...", "numero": "...", "xml": "<NFSe>...</NFSe>", "danfsePdfBase64": "..." }`. Em rejeição, responder HTTP não 2xx com `{ "error": "..." }`.
4. Para consultar enviadas, `POST /consultar` recebe `{ "prestadorCnpj": "...", "govSub": "..." }` e devolve `{ "notas": [{ "chaveAcesso": "...", "numero": "...", "dataEmissao": "...", "tomadorNome": "...", "valor": 100, "status": "autorizada", "xml": "...", "danfsePdfBase64": "..." }] }`. A ponte deve listar apenas notas do prestador autorizado e devolver o estado fiscal atualizado.
5. Para cancelar, `POST /cancelar` recebe `{ "prestadorCnpj": "...", "chaveAcesso": "...", "motivo": "erro_emissao|servico_nao_prestado|outros", "justificativa": "...", "govSub": "..." }`. A ponte deve validar a autorização do usuário, os parâmetros e prazos municipais, mapear o motivo para o evento fiscal aplicável e responder somente após confirmação com `{ "status": "cancelada", "eventoId": "..." }`. Caso exija análise fiscal ou o resultado seja incerto, não deve responder `cancelada`.

Sem essas credenciais, o botão de emissão fica indisponível e o site oferece acesso ao [Emissor Nacional oficial](https://www.nfse.gov.br/EmissorNacional). Nenhuma nota é inventada ou considerada autorizada sem retorno fiscal. O login gov.br autentica o usuário do site; por si só não autoriza emissão automática pela API.

A consulta e o cancelamento também dependem da ponte fiscal. O site não guarda notas em `localStorage` nem mantém uma lista própria que possa divergir do estado oficial.

## Publicação

Implantar na Vercel como projeto Next.js e configurar as mesmas variáveis no ambiente de produção. Não colocar certificado, chave ou token no repositório. O PDF do DANFSe é gerado pela ponte e aberto pelo navegador para impressão; a API governamental anterior de geração do PDF foi descontinuada.

## Referências oficiais

- [Documentação técnica da NFS-e](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/)
- [Integração com Login Único gov.br](https://acesso.gov.br/roteiro-tecnico/iniciarintegracao.html)
- [Nota Técnica 008/2026 do DANFSe](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc)
