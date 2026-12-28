# Contratos administrativos – Sardoá/MG

Plataforma de preenchimento de contratos administrativos de pessoal: dados do contratado, declarações, documentos de admissão, assinaturas e contrato em PDF.

## Como abrir

Pelo GitHub Pages: https://lucassouto2708-ship-it.github.io/contrato-sardoa/

Para ativar: **Settings → Pages → Build and deployment**, em *Source* escolha **Deploy from a branch**, em *Branch* escolha **main** e **/ (root)**, e clique em **Save**.

## Onde ficam os dados

Os contratos e documentos ficam guardados **somente no navegador do computador em que foram preenchidos**. Eles não vão para o GitHub nem para outro servidor, mesmo usando o site do GitHub Pages. Outra pessoa que abrir o endereço vê o sistema vazio.

- Cada computador tem a sua própria lista e a sua própria numeração. Emita os contratos em um único computador para não repetir número.
- Limpar os dados do navegador apaga tudo. Baixe os contratos com frequência pelo botão "Baixar com documentos (ZIP)".
- Não há senha: quem usar o mesmo navegador vê os contratos.

**Nunca envie contratos, documentos ou cadastros preenchidos para este repositório.**

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Página; `data-municipio` define o município |
| `style.css` | Visual |
| `core.js` | Regras, validações e texto do contrato |
| `pdf.js` | Geração do PDF e do dossiê |
| `store.js` | Armazenamento |
| `app.js` | Telas |
