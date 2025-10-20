/**
 * TOTVS Moda — Formulário de Cadastro de Cliente (Ambiente de Treino)
 * Stack: Node.js + Express (servidor) + HTML simples (frontend)
 *
 * Rotas:
 *  - GET  /  -> página do formulário
 *  - POST /api/cadastrar-cliente -> recebe o formulário, autentica (OAuth2) e envia para a API do TOTVS
 *
 * Pré-requisitos:
 *  - Node.js LTS instalado (node e npm no PATH)
 *  - Arquivo .env com AUTH_URL, CLIENTS_URL, CLIENT_ID, CLIENT_SECRET, TENANT, COMPANY_CODE etc.
 */
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const dotenv = require('dotenv');
const dayjs = require('dayjs');

dotenv.config();
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

// =====================
// Helpers
// =====================
function normalizeCpfCnpj(doc) {
  return (doc || '').replace(/\D/g, '');
}
function toIsoDateOrNull(brDate) {
  if (!brDate) return null;
  const s = String(brDate).trim();
  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  if (ddmmyyyy.test(s)) {
    const [, d, m, y] = s.match(ddmmyyyy);
    return dayjs(`${y}-${m}-${d}`).format('YYYY-MM-DD');
  }
  const d = dayjs(s);
  return d.isValid() ? d.format('YYYY-MM-DD') : null;
}

// =====================
// OAuth — pega access_token via Client Credentials
// =====================
async function getAccessToken() {
  const {
    AUTH_URL,
    OAUTH_GRANT_TYPE = 'client_credentials',
    CLIENT_ID,
    CLIENT_SECRET,
    OAUTH_SCOPE = '',
    OAUTH_USE_BASIC = 'false',
  } = process.env;

  if (!AUTH_URL || !CLIENT_ID || !CLIENT_SECRET) {
    throw new Error('Defina AUTH_URL, CLIENT_ID e CLIENT_SECRET no .env');
  }

  const body = new URLSearchParams();
  body.append('grant_type', OAUTH_GRANT_TYPE);
  if (OAUTH_SCOPE) body.append('scope', OAUTH_SCOPE);

  // Muitos servidores aceitam no body:
  body.append('client_id', CLIENT_ID);
  body.append('client_secret', CLIENT_SECRET);

  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (String(OAUTH_USE_BASIC).toLowerCase() === 'true') {
    const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
    headers['Authorization'] = `Basic ${basic}`;
  }

  const { data } = await axios.post(AUTH_URL, body, { headers, timeout: 20000 });
  if (!data.access_token) {
    throw new Error('Auth não retornou access_token: ' + JSON.stringify(data));
  }
  return data.access_token;
}

// =====================
// Mapeia Form -> Payload TOTVS (AddressModel)
// =====================
function buildCustomerPayload(body) {
  const address = {
    publicPlace: body.PUBLIC_PLACE || null,
    address: body.NM_LOGRADOURO || null,
    addressNumber: body.NR_LOGRADOURO ? parseInt(body.NR_LOGRADOURO, 10) : null,
    neighborhood: body.DS_BAIRRO || null,
    cityName: body.DS_CIDADE || null,
    stateAbbreviation: body.DS_UF || null,
    cep: (body.CD_CEP || '').replace(/\D/g, ''),
    countryName: body.DS_PAIS || 'Brasil',
  };

  return {
    nome: (body.NM_PESSOA || '').trim(),
    tipoPessoa: (normalizeCpfCnpj(body.NR_CPFCNPJ).length > 11 ? 'J' : 'F'),
    cpfCnpj: normalizeCpfCnpj(body.NR_CPFCNPJ),
    dataNascimento: toIsoDateOrNull(body.DT_NASCIMENTO),
    email: (body.DS_EMAIL || '').trim(),
    telefone: (body.NM_CONTATO || '').replace(/\D/g, ''),
    address,
    origemCadastro: 'FORM_WEB',
  };
}

// =====================
// Página do Formulário
// =====================
app.get('/', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html>
<html lang="pt-br">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cadastro de Cliente - TOTVS Moda (Treino)</title>
  <style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,Helvetica,Arial,sans-serif;background:#0f172a;color:#e2e8f0;margin:0}
    header{padding:24px 16px;background:linear-gradient(135deg,#3b82f6,#8b5cf6)}
    header h1{margin:0;font-weight:700}
    main{max-width:980px;margin:24px auto;padding:0 16px}
    form{background:#111827;border:1px solid #374151;border-radius:16px;padding:24px}
    .grid{display:grid;grid-template-columns:repeat(12,1fr);gap:12px}
    .col-12{grid-column:span 12}.col-6{grid-column:span 6}.col-4{grid-column:span 4}.col-3{grid-column:span 3}
    label{display:block;font-size:12px;color:#9ca3af;margin:8px 0 4px}
    input,select{width:100%;background:#0b1220;border:1px solid #334155;color:#e2e8f0;padding:10px;border-radius:10px;outline:none}
    input:focus{border-color:#60a5fa}
    .actions{display:flex;gap:12px;margin-top:16px}
    .btn{padding:12px 16px;border-radius:9999px;border:none;cursor:pointer;font-weight:600}
    .btn-primary{background:#22c55e;color:#0b1220}.btn-danger{background:#ef4444;color:#fff}
    .note{font-size:12px;color:#94a3b8;margin-top:8px}
    .card{background:#0b1220;border:1px solid #1f2937;border-radius:12px;padding:12px;margin-top:16px}
    .mono{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;white-space:pre-wrap}
  </style>
</head>
<body>
  <header><h1>Cadastro de Cliente — TOTVS Moda (Treino)</h1></header>
  <main>
    <form id="f" class="grid">
      <div class="col-12"><strong>Dados do Cliente</strong></div>
      <div class="col-12">
        <label>Nome completo (NM_PESSOA)</label>
        <input name="NM_PESSOA" required />
      </div>
      <div class="col-6">
        <label>CPF/CNPJ (NR_CPFCNPJ)</label>
        <input name="NR_CPFCNPJ" required />
      </div>
      <div class="col-6">
        <label>WhatsApp (NM_CONTATO)</label>
        <input name="NM_CONTATO" placeholder="(11) 99999-9999" />
      </div>
      <div class="col-6">
        <label>E-mail (DS_EMAIL)</label>
        <input type="email" name="DS_EMAIL" />
      </div>
      <div class="col-6">
        <label>Data de nascimento (DT_NASCIMENTO)</label>
        <input type="text" name="DT_NASCIMENTO" placeholder="DD/MM/AAAA" />
      </div>

      <div class="col-12"><strong>Endereço (AddressModel)</strong></div>
      <div class="col-3">
        <label>CEP (CD_CEP)</label>
        <input name="CD_CEP" />
      </div>
      <div class="col-3">
        <label>Tipo Logradouro (PUBLIC_PLACE)</label>
        <select name="PUBLIC_PLACE">
          <option value="">—</option>
          <option>Rua</option><option>Avenida</option><option>Travessa</option><option>Alameda</option><option>Estrada</option>
        </select>
      </div>
      <div class="col-6">
        <label>Endereço (NM_LOGRADOURO)</label>
        <input name="NM_LOGRADOURO" />
      </div>
      <div class="col-3">
        <label>Número (NR_LOGRADOURO)</label>
        <input name="NR_LOGRADOURO" />
      </div>
      <div class="col-3">
        <label>Bairro (DS_BAIRRO)</label>
        <input name="DS_BAIRRO" />
      </div>
      <div class="col-3">
        <label>Cidade (DS_CIDADE)</label>
        <input name="DS_CIDADE" />
      </div>
      <div class="col-3">
        <label>UF (DS_UF)</label>
        <input name="DS_UF" maxlength="2" />
      </div>
      <div class="col-6">
        <label>Complemento (DS_COMPLEMENTO)</label>
        <input name="DS_COMPLEMENTO" />
      </div>
      <div class="col-6">
        <label>Ponto de referência (DS_REFERENCIA)</label>
        <input name="DS_REFERENCIA" />
      </div>
      <div class="col-3">
        <label>País (DS_PAIS)</label>
        <input name="DS_PAIS" value="Brasil" />
      </div>

      <div class="col-12 actions">
        <button class="btn btn-primary" type="submit">Salvar</button>
        <button class="btn btn-danger" type="reset">Cancelar</button>
      </div>
    </form>

    <div class="note">O formulário envia para <span class="mono">/api/cadastrar-cliente</span>. Configure o arquivo <span class="mono">.env</span>.</div>
    <div id="out" class="card mono" hidden></div>
  </main>

  <script>
    const f = document.getElementById('f');
    const out = document.getElementById('out');
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(f);
      const payload = Object.fromEntries(fd.entries());
      out.hidden = false; out.textContent = 'Enviando...';
      try{
        const res = await fetch('/api/cadastrar-cliente',{
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        out.textContent = JSON.stringify(data, null, 2);
      }catch(err){
        out.textContent = 'Erro de rede: ' + err.message;
      }
    });
  </script>
</body>
</html>`);
});

// =====================
// API Proxy -> TOTVS
// =====================
app.post('/api/cadastrar-cliente', async (req, res) => {
  try {
    const token = await getAccessToken();
    const payload = buildCustomerPayload(req.body || {});

    const { CLIENTS_URL, TENANT, COMPANY_CODE } = process.env;
    if (!CLIENTS_URL) throw new Error('Defina CLIENTS_URL no .env');

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
    if (TENANT) headers['x-tenant'] = TENANT;
    if (COMPANY_CODE) headers['x-company'] = COMPANY_CODE;

    const { data } = await axios.post(CLIENTS_URL, payload, { headers, timeout: 20000 });
    res.json({ ok: true, sent: payload, response: data });
  } catch (err) {
    const status = err.response?.status || 500;
    res.status(status).json({
      ok: false,
      message: err.message,
      details: err.response?.data || err.stack,
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor on http://localhost:${PORT}`));
