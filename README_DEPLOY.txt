# Deploy — Render / Railway

## Render (mais simples)
1. Crie um repositório **GitHub** e suba estes arquivos.
2. Acesse **render.com → New → Blueprint** e aponte para este repositório.
3. Render vai ler o `render.yaml`. Clique **Apply** para criar o serviço.
4. Em **Environment → Environment Variables**, configure:
   - AUTH_URL = https://apitotvsmoda.bhan.com.br/api/totvsmoda/oauth/token
   - CLIENTS_URL = https://apitotvsmoda.bhan.com.br/api/totvsmoda/v2/clientes
   - CLIENT_ID = cvltreinoapiv2
   - CLIENT_SECRET = 5534695298
   - TENANT = cvltreino
   - COMPANY_CODE = 004
5. Clique **Deploy**. Quando a barra ficar verde, abra a URL pública (ex: https://totvs-form.onrender.com).

## Railway (alternativa)
1. Crie um repositório GitHub com estes arquivos.
2. Em **railway.app → New Project → Deploy from GitHub** e selecione o repositório.
3. Railway detecta `Procfile` e `package.json` automaticamente.
4. Em **Variables**, adicione as variáveis de ambiente (mesma lista acima).
5. Clique **Deploy** e use a URL pública gerada.

> O servidor já usa `process.env.PORT`, então Render/Railway atribuirão a porta automaticamente.
