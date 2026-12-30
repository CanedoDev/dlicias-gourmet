# D’licias Gourmet · Home v5 amarela

Versão web para prévia pública da Home aprovada, construída em HTML, CSS e JavaScript sem etapa de build.

- [Figma desktop](https://www.figma.com/design/s12PPGDjZcTPt8ajyG667I/?node-id=45-1314)
- [Figma mobile](https://www.figma.com/design/s12PPGDjZcTPt8ajyG667I/?node-id=45-1696)

Os preços de R$ 00,00, a menção de 5,0 no Google, o endereço «Endereço em breve» e as fotos são provisórios. A publicação é uma prévia de layout e interações. A página pede aos buscadores que evitem indexá-la. A abertura editorial móvel v6 está fora do escopo.

## Página de pedido (`pedido.html`)

Três passos: escolher (busca e categorias), entrega e dados (hoje ou encomenda, retirada ou entrega) e revisão. A sacola é a mesma da Home e fica salva no navegador; nome, telefone e endereço ficam só na aba aberta.

**É uma prévia.** Preços (R$ 00,00), disponibilidade, endereço, taxa de entrega, pagamento e opções de formato precisam da confirmação da loja. Salgados e cafés ainda não têm itens. Nada é enviado: o WhatsApp comercial não está cadastrado, então a página prepara o texto para copiar. Quando o número for confirmado, preencha `WHATSAPP` em `catalogo.js` (só dígitos, com 55 e DDD).

| Arquivo | Função |
|---|---|
| `catalogo.js` | Produtos, sacola, validação e texto do pedido |
| `pedido.html`, `pedido.js`, `pedido.css` | Página de pedido |
| `tests/pedido.test.cjs` | Testes: `node --test tests/pedido.test.cjs` |

O formulário de encomenda da Home também não transmite dados. O link do Instagram segue o perfil indicado no design. Os links de perguntas e privacidade mostram o estado da prévia enquanto se aguardam os textos definitivos.

Para abrir em desenvolvimento, execute `python -m http.server 8080` nesta pasta e visite `http://localhost:8080`. No GitHub Pages, selecione a raiz de `main`, com caminhos relativos para os arquivos do projeto.
