// Partial-pivot elimination shared by the bounded engineering models.
export function solveLinear(matrix: number[][], vector: number[]): number[] | null {
  const size = vector.length,
    rows = matrix.map((r, i) => [...r, vector[i]]);
  const scale = Math.max(...matrix.flat().map(Math.abs), 1);
  for (let col = 0; col < size; col++) {
    let pivot = col;
    for (let r = col + 1; r < size; r++)
      if (Math.abs(rows[r][col]) > Math.abs(rows[pivot][col])) pivot = r;
    if (Math.abs(rows[pivot][col]) < scale * 1e-10) return null;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    for (let r = col + 1; r < size; r++) {
      const factor = rows[r][col] / rows[col][col];
      for (let c = col; c <= size; c++) rows[r][c] -= factor * rows[col][c];
    }
  }
  const result = Array<number>(size).fill(0);
  for (let r = size - 1; r >= 0; r--) {
    let value = rows[r][size];
    for (let c = r + 1; c < size; c++) value -= rows[r][c] * result[c];
    result[r] = value / rows[r][r];
  }
  return result.every(Number.isFinite) ? result : null;
}
