/** Номера страниц для пагинации: 1 … 4 5 6 7 8 … 20. */
export function pageNumbers(page: number, totalPages: number): (number | '…')[] {
  const showPages = 5
  let start = Math.max(1, page - Math.floor(showPages / 2))
  const end = Math.min(totalPages, start + showPages - 1)
  start = Math.max(1, end - showPages + 1)

  const result: (number | '…')[] = []
  if (start > 1) {
    result.push(1)
    if (start > 2) result.push('…')
  }
  for (let p = start; p <= end; p += 1) result.push(p)
  if (end < totalPages) {
    if (end < totalPages - 1) result.push('…')
    result.push(totalPages)
  }
  return result
}
