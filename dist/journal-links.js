// Use publisher-specific identifiers, never a feed's arbitrary link field.
export const publishers = Object.freeze({
  frontiers: 'Frontiers', mdpi: 'MDPI', nature: 'Nature Portfolio', plos: 'PLOS', sciencedirect: 'ScienceDirect',
});

export function publisherFeed(org, key) {
  if (typeof key !== 'string' || !/^[a-z0-9][a-z0-9-]{0,78}[a-z0-9X]$/.test(key)) return null;
  if (org === 'frontiers') return 'https://www.frontiersin.org/journals/' + key + '/rss';
  if (org === 'mdpi') return 'https://www.mdpi.com/rss/journal/' + key;
  if (org === 'nature') return 'https://www.nature.com/' + key + '.rss';
  if (org === 'plos') return 'https://journals.plos.org/' + key + '/feed/atom';
  if (org === 'sciencedirect' && /^\d{4}-\d{3}[\dX]$/.test(key))
    return 'https://rss.sciencedirect.com/publication/science/' + key.replace('-', '');
  return null;
}

export function publisherArticle(org, key) {
  if (typeof key !== 'string' || key.length > 150 || key.includes('..')) return null;
  if (org === 'frontiers' && /^10\.3389\/[a-z0-9.]+$/.test(key)) return 'https://www.frontiersin.org/articles/' + key;
  if (org === 'mdpi' && /^\d{4}-\d{3}[\dX]\/\d+\/\d+\/\d+$/.test(key)) return 'https://www.mdpi.com/' + key;
  if (org === 'nature' && /^[a-z0-9][a-z0-9.-]+$/i.test(key)) return 'https://www.nature.com/articles/' + key;
  if (org === 'plos' && /^10\.1371\/journal\.[a-z0-9.]+$/.test(key)) return 'https://doi.org/' + key;
  if (org === 'sciencedirect' && /^[a-z0-9]{14,21}$/i.test(key)) return 'https://www.sciencedirect.com/science/article/pii/' + key;
  return null;
}
