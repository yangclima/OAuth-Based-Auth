const { promisify } = require("util");
const jwt = require("jsonwebtoken");
const jwksClient = require("jwks-rsa");

const verifyAsync = promisify(jwt.verify);

// Como o Google rotaciona as chaves de assinatura, precisamos buscar a chave pública correta para verificar o token. A biblioteca jwks-rsa facilita isso.
function getKey(header, callback) {
  const client = jwksClient({
    jwksUri: "https://www.googleapis.com/oauth2/v3/certs",
  });

  client.getSigningKey(header.kid, function (err, key) {
    const signingKey = key.getPublicKey();
    callback(null, signingKey);
  });
}

// Essa função verifica a assinatura do id_token e valida suas claims (como issuer, audience, exp, etc.). Se o token for válido, retorna o payload decodificado.
async function verifyIdToken(token) {
  try {
    const decoded = await verifyAsync(token, getKey, {
      audience: process.env.CLIENT_ID,
      issuer: "https://accounts.google.com",
    });
    return decoded;
  } catch (err) {
    throw new Error("Token inválido: " + err.message);
  }
}

module.exports = {
  verifyIdToken,
};
