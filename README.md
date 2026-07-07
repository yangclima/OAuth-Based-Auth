# Passo 1: Configurar o provedor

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
