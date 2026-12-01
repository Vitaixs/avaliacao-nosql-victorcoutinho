# Evidências do estudante

Nome: Victor Coutinho de Lima Martins

Turma: 3-DSM

Data dos testes: 30/11/2026

## 1. API e CRUD

- `GET /api/health` retornou HTTP 200 com conexão ao MongoDB.
- `POST /api/products` criou “Monitor de teste” com HTTP 201, ID e timestamps. Preço negativo, estoque negativo, fracionário ou ausente e categoria inexistente retornaram HTTP 400.
- `GET /api/products/:id` retornou HTTP 200 para o produto criado, 400 para ID inválido e 404 para um ObjectId inexistente.
- `PATCH /api/products/:id` retornou HTTP 200 com preço 950 e estoque de 10 para 8 após receber `estoqueDelta: -2`. Uma baixa de 9 foi recusada. Entre duas baixas simultâneas de 5, uma recebeu HTTP 200 e a outra HTTP 400. O saldo ficou em 3.
- `DELETE /api/products/:id` retornou HTTP 200 com `ativo: false`. O GET pelo ID confirmou a desativação.

## 2. Operadores

Requisições GET em `/api/products`, antes da desativação do Monitor de teste.

| Parâmetros | Operador | Total |
| --- | --- | ---: |
| `ativo=true` | Igualdade | 13 |
| `estoqueMax=10` | `$lte` | 10 |
| `precoMin=100&precoMax=500` | `$gte` e `$lte` | 6 |
| `termo=usb` | Regex em nome ou descrição | 4 |
| `termo=.*` | Busca literal com caracteres escapados | 0 |
| `ativo=true&precoMin=100` | `$and` | 10 |
| `ativo=true&precoMin=100&modo=ou` | `$or` | 16 |
| `somenteComDescricao=true` | `$exists: true` | 16 |
| `somenteComDescricao=false` | `$exists: false` | 1 |

## 3. Paginação e aggregation

- As páginas 1 e 2, com `limit=5`, retornaram cinco produtos cada, sem IDs repetidos. A listagem indicou 17 produtos e quatro páginas.
- `limit=100` foi limitado a 50. `page=0` retornou HTTP 400.
- `GET /api/reports/stock-by-category` retornou quatro categorias após a desativação. O valor soma `preco × estoque` de cada produto ativo.

| Categoria | Produtos ativos | Unidades em estoque | Valor total |
| --- | ---: | ---: | ---: |
| Armazenamento | 3 | 91 | R$ 18.380,00 |
| Informática | 3 | 16 | R$ 66.500,00 |
| Periféricos | 3 | 62 | R$ 14.959,00 |
| Áudio | 3 | 46 | R$ 6.947,50 |

## 4. Segurança e monitoramento

- A configuração lê a URI de `.env`. O Git confirmou que `.env` e `backup/` são ignorados.
- O serviço valida tipos de payload, ObjectIds e categorias. A API monta os filtros com os parâmetros previstos e devolve mensagens de erro sem stack trace. O ambiente de teste usou MongoDB local. Em uma instância com autenticação, a API deve usar um usuário com papel `readWrite` apenas na base da avaliação.
- A consulta `db.products.find({ ativo: true, preco: { $gte: 100, $lte: 1000 } }).explain("executionStats")` retornou `executionTimeMillis: 2`, `totalDocsExamined: 17`, `totalKeysExamined: 0` e plano `COLLSCAN`.
- O índice composto começa por `categoriaId`. A consulta medida filtra por `ativo` e `preco`, campos que um índice iniciado por `ativo` e seguido por `preco` poderia usar para localizar a faixa com menos documentos examinados.

## 5. Backup e restauração

Comandos executados com o MongoDB Database Tools no Windows, a partir da pasta `template`.

```powershell
mongodump --uri="mongodb://127.0.0.1:27017" --db=avaliacao_nosql_dsm_local_9f6d986c --out=./backup
mongorestore --uri="mongodb://127.0.0.1:27017" --nsInclude="avaliacao_nosql_dsm_local_9f6d986c.*" --nsFrom="avaliacao_nosql_dsm_local_9f6d986c.*" --nsTo="avaliacao_nosql_dsm_local_9f6d986c_restore.*" ./backup
```

O `mongorestore` registrou 21 documentos restaurados e zero falhas. No banco de destino, o `mongosh` confirmou 4 categorias, 17 produtos e o índice `categoriaId_1_ativo_1` na coleção `products`.

## 6. Checklist final do aluno

- [x] Criei ou abri meu repositório individual a partir do template.
- [x] Configurei `.env` para a base local de avaliação e mantive o arquivo fora do Git.
- [x] Instalei as dependências e iniciei a API.
- [x] Completei as validações e o índice de `Product`.
- [x] Implementei criação e consulta por ID.
- [x] Implementei os filtros e operadores solicitados.
- [x] Implementei atualização com `$set` e `$inc` e desativação de produto.
- [x] Implementei paginação com limite máximo e ordenação estável.
- [x] Implementei o relatório com Aggregation Framework.
- [x] Verifiquei os cuidados básicos de segurança e executei `explain`.
- [x] Executei backup e restauração em bases de teste.

## 7. Capturas de tela dos testes

As imagens abaixo registram as requisições feitas no Postman.

### Listar produtos

![GET /api/products](evidencias/get-products.png)

### Consultar produto por ID

![GET /api/products/:id](evidencias/get-by-id-products.png)

### Criar produto

![POST /api/products](evidencias/post-products.png)

### Atualizar produto

![PATCH /api/products/:id](evidencias/patch-by-id-products.png)

### Desativar produto

![DELETE /api/products/:id](evidencias/delete-by-id-products.png)

### Relatório de estoque por categoria

![GET /api/reports/stock-by-category](evidencias/get-reports-stock-by-category.png)
