import rules from '../dao-xuyen-dao.mjs';

const SHOWN = ['xuyen-dao', 'tang-duoi', 'loi'];

export default rules.filter(({ name }) => SHOWN.includes(name));
