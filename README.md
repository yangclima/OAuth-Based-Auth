# Configurar o Auth Provider

Para que consigamos usar o fluxo do OAuth precisamos realizar primeiro o `Client Registration` o que pode ser feito seguindo os passos:

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/).
2. Crie um novo projeto
3. Vá em _**APIs e Serviços**_ > _**Tela de consentimento OAuth**_. e clique em _**Vamos Começar**_
   - Preencha todas as informações do seu app e na opção _**Público**_ escolha "Externo"
4. Vá em _**APIs e Serviços**_ > _**Credenciais**_
5. Clique em _**Criar Credenciais**_ > _**Id do client OAuth**_
   - **Tipo de Aplicativo:** Aplicativo da Web
   - **Nome:** Client-Express
   - **Origens JavaScript autorizadas:** `http://localhost:3000`
   - **URIs de redirecionamento autorizados:** `http://localhost:3000/callback`
6. Clique em Criar. Você receberá seu Client ID e Client Secret. Guarde-os como `CLIENT_ID` e `CLIENT_SECRET` no seu `.env`
7. Para o exemplo do `OAuth` você precisará ainda ir em _**APIs e Serviços**_ > _**Biblioteca**_, pesquisar por _**Google Drive API**_ e ao encontrar a API, clicar para ativá-la e em _**APIs e Serviços**_ > _**Tela de permissão OAuth**_ > _**Público-alvo**_ adicionar um usuário de teste.

# Exemplo 01: OAuth

O primeiro exemplo é um fluxo simples de `OAuth` no qual o `Client` solicita acesso de leitura aos arquivos do Google Drive do usuário. O fluxo é o seguinte:

1. O usuário acessa a rota `/login` que redireciona para o Auth Provider (Google) solicitando acesso aos arquivos do Google Drive do usuário (Especificado no `Scope` na requisição).
2. O usuário concede ou nega o acesso.
3. O Auth Provider redireciona o usuário de volta para a rota `/callback` (Especificada no `Redirect URI` na requisição inicial) com um `Authorization Code`, uma concessão de acesso entregue via query params.
4. O `Client` faz uma requisição para o endpoint de tokens do Auth Provider e troca o `Authorization Code` por um `Access Token` e um `Refresh Token`.
5. Com o `Access Token` em mãos, o `Client` faz uma requisição para o endpoint de recurso protegido do Auth Provider (Google Drive API) e recebe os arquivos do usuário.
6. Ocasionalmente, o `Access Token` expira. Quando isso acontece, o `Client` pode usar o `Refresh Token` para solicitar um novo `Access Token` sem precisar que o usuário conceda acesso novamente isso até o `Refresh Token` também expirar.

# Exemplo 02: OpenID Connect (OIDC)

1. O usuário acessa a rota `/login` que redireciona para o Auth Provider (Google) solicitando acesso às informações do usuário (Especificado no `Scope` na requisição).
2. O usuário concede ou nega o acesso.
3. O Auth Provider redireciona o usuário de volta para a rota `/callback` (Especificada no `Redirect URI` na requisição inicial) com um `Authorization Code`, uma concessão de acesso entregue via query params.
4. O `Client` faz uma requisição para o endpoint de tokens do Auth Provider e troca o `Authorization Code` por um `ID Token`.
5. O `Client` decodifica o `ID Token`, verificando sua assinatura e claims como `aud` e `sub` e exibe as informações do usuário na tela.
