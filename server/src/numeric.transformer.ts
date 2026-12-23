/** PostgreSQL returns `numeric` as a string. */
export const numericTransformer = {
  to: (value: number): number => value,
  from: (value: string): number => Number(value),
};
