import { isObjectIdOrHexString } from 'mongoose';
import { Category } from '../models/category.model';
import { Product } from '../models/product.model';
import { HttpError } from '../utils/http-error';
import { parsePagination } from '../utils/pagination';
import { buildProductFilter } from '../utils/query-builders';

export { buildProductFilter };

const fields = ['nome', 'descricao', 'preco', 'ativo', 'categoriaId', 'tags'] as const;

function validateId(value: unknown, field: string) {
  if (typeof value !== 'string' || !isObjectIdOrHexString(value)) {
    throw new HttpError(400, `${field} inválido.`);
  }
  return value;
}

function productFields(data: Record<string, unknown>, creating: boolean) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'Informe um objeto JSON.');
  }
  const allowed = [...fields, creating ? 'estoque' : 'estoqueDelta'];
  for (const field of Object.keys(data)) {
    if (!allowed.includes(field)) throw new HttpError(400, `Campo não permitido: ${field}.`);
  }

  const { nome, descricao, preco, estoque, ativo, categoriaId, tags } = data;
  if (creating && [nome, preco, estoque, categoriaId].some(value => value === undefined)) {
    throw new HttpError(400, 'Informe nome, preco, estoque e categoriaId.');
  }
  if (nome !== undefined && (typeof nome !== 'string' || nome.trim().length < 2 || nome.trim().length > 100)) {
    throw new HttpError(400, 'nome deve ter de 2 a 100 caracteres.');
  }
  if (descricao !== undefined && (typeof descricao !== 'string' || descricao.trim().length > 500)) {
    throw new HttpError(400, 'descricao deve ser um texto de até 500 caracteres.');
  }
  if (preco !== undefined && (typeof preco !== 'number' || !Number.isFinite(preco) || preco < 0)) {
    throw new HttpError(400, 'preco deve ser um número não negativo.');
  }
  if (estoque !== undefined && (typeof estoque !== 'number' || !Number.isSafeInteger(estoque) || estoque < 0)) {
    throw new HttpError(400, 'estoque deve ser um inteiro não negativo.');
  }
  if (ativo !== undefined && typeof ativo !== 'boolean') throw new HttpError(400, 'ativo deve ser booleano.');
  if (tags !== undefined && (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string'))) {
    throw new HttpError(400, 'tags deve ser um array de textos.');
  }
  return Object.fromEntries(fields.filter(field => Object.hasOwn(data, field)).map(field => [field, data[field]]));
}

async function verifyCategory(value: unknown) {
  const id = validateId(value, 'categoriaId');
  if (!(await Category.exists({ _id: id }))) throw new HttpError(400, 'Categoria inexistente.');
}

export async function createProduct(data: Record<string, unknown>) {
  const input = productFields(data, true);
  await verifyCategory(input.categoriaId);
  return Product.create({ ...input, estoque: data.estoque });
}

export async function getProductById(id: string) {
  const item = await Product.findById(validateId(id, 'ID'));
  if (!item) throw new HttpError(404, 'Produto não encontrado.');
  return item;
}

export async function updateProduct(id: string, data: Record<string, unknown>) {
  validateId(id, 'ID');
  const changes = productFields(data, false);
  const delta = data.estoqueDelta;
  if (delta !== undefined && (typeof delta !== 'number' || !Number.isSafeInteger(delta))) {
    throw new HttpError(400, 'estoqueDelta deve ser um inteiro.');
  }
  if (!Object.keys(changes).length && delta === undefined) {
    throw new HttpError(400, 'Informe pelo menos um campo para atualizar.');
  }
  if (Object.hasOwn(changes, 'categoriaId')) await verifyCategory(changes.categoriaId);

  // O filtro do estoque é avaliado na mesma operação que o incremento.
  const filter = { _id: id, ...(typeof delta === 'number' && {
    estoque: { $gte: Math.max(0, -delta), $lte: Number.MAX_SAFE_INTEGER - Math.max(0, delta) },
  }) };
  const item = await Product.findOneAndUpdate(filter, {
    ...(Object.keys(changes).length && { $set: changes }),
    ...(delta !== undefined && { $inc: { estoque: delta } }),
  }, { new: true, runValidators: true });
  if (item) return item;
  if (await Product.exists({ _id: id })) throw new HttpError(400, 'A operação deixaria o estoque fora do intervalo permitido.');
  throw new HttpError(404, 'Produto não encontrado.');
}

export async function deleteProduct(id: string) {
  return updateProduct(id, { ativo: false });
}

export async function listProducts(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query.page, query.limit);
  const filter = buildProductFilter(query);
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function stockByCategory() {
  return Product.aggregate([
    { $match: { ativo: true } },
    { $group: {
      _id: '$categoriaId',
      quantidadeProdutos: { $sum: 1 },
      estoqueTotal: { $sum: '$estoque' },
      valorTotal: { $sum: { $multiply: ['$preco', '$estoque'] } },
    } },
    { $lookup: { from: Category.collection.name, localField: '_id', foreignField: '_id', as: 'categoria' } },
    { $unwind: { path: '$categoria', preserveNullAndEmptyArrays: true } },
    { $project: {
      _id: 0,
      categoriaId: '$_id',
      nomeCategoria: { $ifNull: ['$categoria.nome', null] },
      quantidadeProdutos: 1,
      estoqueTotal: 1,
      valorTotal: { $round: ['$valorTotal', 2] },
    } },
    { $sort: { nomeCategoria: 1, categoriaId: 1 } },
  ]);
}