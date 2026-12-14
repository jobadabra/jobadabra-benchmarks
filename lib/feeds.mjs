// Each hiring system's public postings feed: slug -> [{title, location, url, listed}] (url = the apply form's address). Read by pick-forms.mjs (the draw) and, before a visit, by
// postingGone: is this form's job still open? Guard: test/feeds.test.mjs.
async function json(url, get = fetch) {
  const r = await get(url, {headers: {accept: 'application/json'}, signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), {status: r.status});
  return r.json();
}
export const FEEDS = {
  greenhouse: async (s, get) => (await json(`https://boards-api.greenhouse.io/v1/boards/${s}/jobs`, get)).jobs.map(p => ({title: p.title, location: p.location?.name || '', url: p.absolute_url})),
  ashby: async (s, get) => (await json(`https://api.ashbyhq.com/posting-api/job-board/${s}`, get)).jobs.map(p => ({title: p.title, location: p.location || '', url: `${p.jobUrl}/application`, listed: p.isListed !== false})),
  lever: async (s, get) => (await json(`https://api.lever.co/v0/postings/${s}?mode=json`, get)).map(p => ({title: p.text, location: p.categories?.location || '', url: `${p.hostedUrl}/apply`})),
  workable: async (s, get) => (await json(`https://apply.workable.com/api/v1/widget/accounts/${s}`, get)).jobs.map(p => ({title: p.title, location: [p.city, p.country].filter(Boolean).join(', '), url: `https://apply.workable.com/${s}/j/${p.shortcode}/apply/`})),
};
export const GONE = 'the job was taken down, pick a new form';
const idOf = url => new URL(url).pathname.split('/').filter(part => part && !/^(apply|application)$/.test(part)).at(-1)?.toLowerCase();   // the posting's own id, the same on every address of it

/**
 * Takes a form ({platform, company, url}); true only when the company's own feed answered and no longer holds the posting (or the company's board is gone, 404). Any doubt (another
 * platform, a timeout, a 5xx) is false: the form is visited as before.
 * Why (15 Dec 2026, fixed round 49029595611): form 102's job was taken down on 9 Dec; the page had no form, and each run counted its 10 questions as ours not reached (97% -> 72.1%).
 */
export async function postingGone(form, get = fetch) {
  if (!Object.hasOwn(FEEDS, form.platform || '') || !form.company) return false;
  try { return !(await FEEDS[form.platform](form.company, get)).some(post => idOf(post.url) === idOf(form.url)); } catch (error) { return error.status === 404; }
}
