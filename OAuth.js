const express = require("express");
const session = require("express-session");
const axios = require("axios");
const crypto = require("crypto");

const dotenv = require("dotenv");
const { timeStamp } = require("console");
dotenv.config({ path: "./.env", quiet: true });

const app = express();
const PORT = 3000;

const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const REDIRECT_URI = `http://localhost:${PORT}/callback`;

// Google OAuth Endpoints
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

app.use(
  session({
    secret: crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false },
  }),
);

app.get("/", (req, res) => {
  res.send('<a href="/login"><button>Login with Google</button></a>');
});

// Em produção isso seria um banco de dados ou cache
const stateStore = new Map();

// [ETAPA 01-02] - FRONT CHANNEL (Redireciona para o Auth Provider)
app.get("/login", (req, res) => {
  const scope = "https://www.googleapis.com/auth/drive.metadata.readonly";

  const state = crypto.randomBytes(32).toString("hex");
  stateStore.set(state, { timestamp: Date.now() });

  const authUrl = new URL(AUTH_URL);
  authUrl.searchParams.append("client_id", CLIENT_ID);
  authUrl.searchParams.append("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.append("response_type", "code");
  authUrl.searchParams.append("scope", scope);
  authUrl.searchParams.set("state", state);
  // Solicita refresh token para que o usuário não precise logar novamente
  authUrl.searchParams.append("access_type", "offline");
  // Solicita que o usuário sempre seja solicitado a dar consentimento, mesmo que já tenha dado antes, usado em ambeinte de desenvolvimento para garantir que o refresh token seja enviado
  authUrl.searchParams.append("prompt", "consent");

  res.redirect(authUrl.toString());
});

// [ETAPA 03-04] - BACK CHANNEL (Usa o código de autorização para obter o token de acesso)
app.get("/callback", async (req, res) => {
  const { code, state, error } = req.query;

  // Verifica se o estado é mesmo enviado
  if (!stateStore.has(state)) {
    return res.status(400).send("Invalid state");
  }
  stateStore.delete(state);

  // Verifica se houve algum erro na autenticação
  if (error) {
    return res.status(400).send(`Error: ${error}`);
  }

  // Verifica se o código de autorização foi enviado
  if (!code) {
    return res.status(400).send("Invalid request");
  }

  try {
    const tokenResponse = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: "authorization_code",
        code: code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      },
    );

    const { access_token, refresh_token, expires_in } = tokenResponse.data;

    // Em produção, você deve armazenar esses tokens em um banco de dados seguro ou em um cache, e não na sessão do usuário. Aqui, estamos apenas armazenando na sessão para fins de demonstração.
    req.session.access_token = access_token;
    req.session.refresh_token = refresh_token;
    req.session.expires_in = expires_in;

    // Armazena o tempo máximo de expiração do token na sessão para referência futura
    req.session.token_expiry = Date.now() + expires_in * 1000;
    res.redirect("/dashboard");
  } catch (error) {
    console.error(
      "Erro ao buscar tokens:",
      error.response ? error.response.data : error.message,
    );
    res.status(500).send("Falha ao autenticar");
  }
});

// [ETAPA 05-06] - BACK CHANNEL (Acessa o recurso protegido usando o token de acesso e ocasionalmente renova o token de acesso usando o refresh token)
app.get("/dashboard", async (req, res) => {
  // Verifica se o usuário passou pelo /callback e tem o token na sessão
  if (!req.session.access_token) {
    return res
      .status(401)
      .send('Não autorizado. Por favor, <a href="/login">faça login</a>.');
  }

  // [ETAPA 6] Verifica se o token de acesso expirou e se sim, tenta renová-lo usando o refresh token
  if (Date.now() >= req.session.token_expiry) {
    if (!req.session.refresh_token) {
      return res
        .status(401)
        .send(
          'Sua sessão expirou e não temos um Refresh Token válido. Por favor, <a href="/login">reautentique</a>.',
        );
    }

    try {
      // Faz a requisição de Back Channel para renovar o token de acesso
      const refreshResponse = await axios.post(
        TOKEN_URL,
        new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: req.session.refresh_token,
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
        }),
        {
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        },
      );

      tokenAtual = req.session.access_token = refreshResponse.data.access_token;
      req.session.token_expiry =
        Date.now() + refreshResponse.data.expires_in * 1000;
    } catch (refreshError) {
      console.error(
        "Falha ao renovar o token:",
        refreshError.response ? refreshResponse.data : refreshError.message,
      );
      return res
        .status(401)
        .send(
          'Erro ao renovar credenciais. <a href="/login">Faça login novamente</a>.',
        );
    }
  }

  // [ETAPA 5] Chama a API do Google Drive usando o access_token
  try {
    // Chama a API do Google Drive usando o access_token obtido via OAuth 2.0
    const driveResponse = await axios.get(
      "https://www.googleapis.com/drive/v3/files?pageSize=10&fields=files(id,name,mimeType,iconLink)",
      {
        headers: {
          Authorization: `Bearer ${req.session.access_token}`,
        },
      },
    );

    const arquivos = driveResponse.data.files;

    let listaHtml = arquivos
      .map(
        (arq) => `
      <li>
        <img src="${arq.iconLink}" style="vertical-align: middle; margin-right: 8px;" />
        <strong>${arq.name}</strong> <small>(${arq.mimeType})</small>
      </li>
    `,
      )
      .join("");

    res.send(`
      <h1>Informações vindas do OAuth (Google Drive API)</h1>
      <p>Abaixo estão os últimos 10 arquivos do seu Google Drive que este app agora tem autorização para ler:</p>
      <ul>
        ${listaHtml || "<li>Nenhum arquivo encontrado ou permissão negada.</li>"}
      </ul>
      <hr>
      <h3>JSON bruto retornado pela API do Drive:</h3>
      <pre>${JSON.stringify(driveResponse.data, null, 2)}</pre>
    `);
  } catch (error) {
    console.error(
      "Erro na API do Drive:",
      error.response ? error.response.data : error.message,
    );
    res.status(500).send("Erro ao ler os arquivos do Google Drive.");
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
