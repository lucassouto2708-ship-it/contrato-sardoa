# Contratos administrativos – Sardoá/MG

Plataforma de preenchimento de contratos administrativos de pessoal: dados do contratado, declarações, documentos de admissão, assinaturas e contrato em PDF.

## Como abrir

Pelo GitHub Pages: https://lucassouto2708-ship-it.github.io/contrato-sardoa/

Para ativar: **Settings → Pages → Build and deployment**, em *Source* escolha **Deploy from a branch**, em *Branch* escolha **main** e **/ (root)**, e clique em **Save**.

## Onde ficam os dados

Os contratos e documentos ficam guardados **somente no navegador do computador em que foram preenchidos**. Eles não vão para o GitHub nem para outro servidor, mesmo usando o site do GitHub Pages. Outra pessoa que abrir o endereço vê o sistema vazio.

- Cada computador tem a sua própria lista e a sua própria numeração. Emita os contratos em um único computador para não repetir número.
- Limpar os dados do navegador apaga tudo. Faça backup com frequência (veja abaixo).
- Não há senha: quem usar o mesmo navegador vê os contratos.

**Nunca envie contratos, documentos ou cadastros preenchidos para este repositório.**

## Backup

Na lista de contratos, **Fazer backup** gera um arquivo `.backup` com o cadastro do município, os contratos, os rascunhos e os documentos. Guarde fora do computador (pen drive ou Drive com acesso restrito).

**Restaurar backup** recupera tudo em qualquer computador. Ele substitui o que estiver no navegador, e a tela avisa antes se algum contrato seria perdido.

O arquivo contém dados pessoais e não tem senha.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Página; `data-municipio` define o município |
| `style.css` | Visual |
| `core.js` | Regras, validações e texto do contrato |
| `pdf.js` | Geração do PDF e do dossiê |
| `store.js` | Armazenamento |
| `backup.js` | Formato do arquivo de backup: cria, confere e lê |
| `app.js` | Telas |
