export function formatearPrecio(valor: number): string {
  const [parteEntera, parteDecimal] = valor.toFixed(2).split('.');
  const enteroConSeparadores = parteEntera.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    '.',
  );

  return parteDecimal === '00'
    ? `$ ${enteroConSeparadores}`
    : `$ ${enteroConSeparadores},${parteDecimal}`;
}
