import { HttpError } from './http-error';

export function parsePagination(rawPage?: unknown, rawLimit?: unknown) {
  function positiveInteger(value: unknown, fallback: number, field: string) {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
      throw new HttpError(400, `${field} deve ser um inteiro positivo.`);
    }
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1) {
      throw new HttpError(400, `${field} deve ser um inteiro positivo.`);
    }
    return number;
  }

  const page = positiveInteger(rawPage, 1, 'page');
  const limit = Math.min(positiveInteger(rawLimit, 10, 'limit'), 50);
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) throw new HttpError(400, 'Página fora do intervalo.');
  return { page, limit, skip };
}