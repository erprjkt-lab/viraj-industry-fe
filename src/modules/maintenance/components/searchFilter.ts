/** Select filterOption matching the visible label, case-insensitively. */
export const searchFilter = (input: string, option?: { label?: unknown }) =>
  String(option?.label ?? '')
    .toLowerCase()
    .includes(input.toLowerCase())
