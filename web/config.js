// Repository that receives shared records (as issues) and hosts the catalog.
export const REPO = 'Benoo888/Fisherprice_muziekdoos_plaatmaker';
export const ISSUE_NEW_URL = `https://github.com/${REPO}/issues/new`;
export const CATALOG_URL = `https://raw.githubusercontent.com/${REPO}/main/catalog/records.json`;
export const issueUrl = (id) => `https://github.com/${REPO}/issues/${id}`;
