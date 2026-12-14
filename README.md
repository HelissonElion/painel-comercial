# Painel comercial DFimóveis · 62imóveis

Comparativo comercial 2026 × 2025 com login e controle de acesso.

## Como funciona

- **Site estático** (GitHub Pages). O código não contém números, senhas nem links das planilhas.
- **Login** pelo Firebase Authentication: e-mail e senha, ou conta Google.
- **Controle de acesso** nas regras do Firestore (`firestore.rules`):
  - o administrador (`supervisor@dfimoveis.com.br`) libera ou remove e-mails e escolhe o perfil;
  - **Gestor** lê o painel completo (`dados/painel`);
  - **Promotor** lê só o próprio documento (`pv/{promotor}`): números e comissão dele;
  - só e-mails confirmados leem algo; todo o resto é negado.
- **Dados**: publicados pela rotina automática do repositório privado `dfi-financeiro`
  (workflow "Painel comercial"): todo dia às 7h10 a partir das planilhas; no dia 1º com
  cancelamentos e ativos do ADM; no dia 20 com a falta de pagamento do ADM.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Telas de login, painel e administração |
| `js/app.js` | Login, perfis, administração de acessos |
| `js/painel.js` | Cálculos, comissão e gráficos |
| `js/config.js` | Configuração pública do projeto Firebase |
| `js/firebase.js` | SDK oficial do Firebase 10.14.1 (CDN do Google, versão fixa) |
| `js/logos.js` | Logomarcas embutidas |
| `firestore.rules` | Regras de segurança (publicadas no console do Firebase) |

## Mudar as regras

Edite `firestore.rules` e cole o conteúdo em Firebase → Firestore Database → Regras → Publicar.
Se trocar o administrador, altere o e-mail em `firestore.rules` **e** em `js/config.js`.
