import { FilterQuery } from 'mongoose';
import { HttpError } from './http-error';

export function buildProductFilter(query: Record<string, unknown>): FilterQuery<unknown> {
  const clauses: FilterQuery<unknown>[] = [];

  function boolean(field: string) {
    const value = query[field];
    if (value === undefined) return undefined;
    if (value === 'true' || value === 'false') return value === 'true';
    throw new HttpError(400, `${field} deve ser true ou false.`);
  }

  function number(field: string) {
    const value = query[field];
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(Number(value))) {
      throw new HttpError(400, `${field} deve ser um número não negativo.`);
    }
    return Number(value);
  }

  const ativo = boolean('ativo');
  if (ativo !== undefined) clauses.push({ ativo });

  const estoqueMax = number('estoqueMax');
  if (estoqueMax !== undefined) clauses.push({ estoque: { $lte: estoqueMax } });

  const min = number('precoMin');
  const max = number('precoMax');
  if (min !== undefined && max !== undefined && min > max) {
    throw new HttpError(400, 'precoMin deve ser menor ou igual a precoMax.');
  }
  if (min !== undefined || max !== undefined) {
    clauses.push({ preco: {
      ...(min !== undefined && { $gte: min }),
      ...(max !== undefined && { $lte: max }),
    } });
  }

  const { termo, modo } = query;
  if (termo !== undefined) {
    if (typeof termo !== 'string' || !termo.trim() || termo.length > 100) {
      throw new HttpError(400, 'termo deve conter de 1 a 100 caracteres.');
    }
    const literal = termo.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(literal, 'i');
    clauses.push({ $or: [{ nome: regex }, { descricao: regex }] });
  }

  const descricao = boolean('somenteComDescricao');
  if (descricao !== undefined) clauses.push({ descricao: { $exists: descricao } });
  if (modo !== undefined && modo !== 'e' && modo !== 'ou') {
    throw new HttpError(400, 'modo deve ser e ou ou.');
  }
  return clauses.length ? { [modo === 'ou' ? '$or' : '$and']: clauses } : {};
}