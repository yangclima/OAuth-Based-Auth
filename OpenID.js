const express = require("express");
const session = require("express-session");
const { verifyIdToken } = require("./utils");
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

// Google OpenID Connect Endpoints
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
  const scope = "openid email profile phone";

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

// [ETAPA 03-04] - BACK CHANNEL (Troca o código de autorização pelo token de acesso)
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

    const { id_token } = tokenResponse.data;

    const decodedIdToken = await verifyIdToken(id_token);

    // Em produção, você deve armazenar esses tokens em um banco de dados seguro ou em um cache e/ou extrair os dados para criar uma conta ou exibir no frontend, e não na sessão do usuário. Aqui, estamos apenas armazenando na sessão para fins de demonstração.
    req.session.id_token = id_token;
    req.session.decoded_id_token = decodedIdToken;

    res.redirect("/dashboard");
  } catch (error) {
    console.error(
      "Erro de autenticação:",
      error.response ? error.response.data : error.message,
    );
    res.status(500).send("Falha ao autenticar");
  }
});

// [ETAPA 05] - BACK CHANNEL (Decodifica, verifica sua assinatura e claims e exibe os dados do usuário)
app.get("/dashboard", async (req, res) => {
  // Verifica se o usuário passou pelo /callback e tem o token na sessão
  if (!req.session.id_token) {
    return res
      .status(401)
      .send('Não autorizado. Por favor, <a href="/login">faça login</a>.');
  }

  try {
    res.send(`
      <h1>OpenID Connect</h1>
      <pre>${JSON.stringify(req.session.decoded_id_token, null, 2)}</pre>
    `);
  } catch (error) {
    console.error(
      "Erro ao buscar dados do usuário:",
      error.response ? error.response.data : error.message,
    );
    res.status(500).send("Erro ao carregar os dados do perfil.");
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
