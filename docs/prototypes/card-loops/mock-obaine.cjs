// The API Obaine's front expects, answered in the browser for record-obaine.cjs: the 8 athletes of its code, first names
// only (the hero GIF spells them), no texts (Grégoire's choice of 30 November 2026, nothing invented about real people).
const PEOPLE = [['Romain', 'romainghio'], ['Mathilde', 'mathildepetriaux'], ['Ange', 'angekunzli'], ['Mathieu', 'mathieumaraio'], ['Yannick', 'yannickmatejicek'], ['Alizée', 'alizeepaties'], ['Maëlie', 'maelieabadie'], ['Alban', 'albanmauzac']];
const athletes = PEOPLE.map(([first, slug], i) => ({ id: i + 1, name: '', firstName: first, socials: { teaser: '', lastVlog: '', vlogsPlaylist: '', discordLink: '' }, createdAt: '2023-07-01', updatedAt: '2023-07-01', presentation: '', prizes: '', fanExpectations: '', email: '', phoneNumber: '', birthDate: '2000-01-01', images: { portrait: `visuals-${slug}-portrait.jpg`, discord: `visuals-${slug}-discord.png` } }));
async function mock(page) {
  await page.route('**/api/**', async (r) => {
    const u = new URL(r.request().url()), body = r.request().postDataJSON?.() ?? null;
    if (u.pathname.endsWith('/athletes')) return r.fulfill({ json: { athletes } });
    if (u.pathname.endsWith('/athlete')) { const f = body?.body?.firstName ?? body?.firstName; return r.fulfill({ json: athletes.find((a) => a.firstName === f) ?? athletes[0] }); }
    if (u.pathname.endsWith('/rewards')) return r.fulfill({ json: { rewards: [] } });
    if (u.pathname.endsWith('/stripe-links')) return r.fulfill({ json: { links: { monthly: '#', annual: '#', free: '#', monthlyTest: '#', annualTest: '#', freeTest: '#' } } });
    if (u.pathname.endsWith('/sponsored-athletes')) return r.fulfill({ json: { athletes: [] } });
    return r.fulfill({ json: {} });
  });
  await page.route(/(youtube\.com|youtube-nocookie\.com|ytimg\.com|giphy\.com|stripe\.com)/, (r) => r.abort());
}
module.exports = { mock, athletes };
