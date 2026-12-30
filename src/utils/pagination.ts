export function pageMeta(total: number, page: number, limit: number) {
  return { total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit };
}