export const ungroupLira = value => String(value).replace(/\./g,'');
export function formatLira(value) {
  const [whole, fraction] = String(value).split(',');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  return fraction === undefined ? grouped : grouped + ',' + fraction;
}
