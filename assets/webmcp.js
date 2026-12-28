// WebMCP: read-only tools for agents running in the visitor's browser. Does nothing where the API is missing.
// Chrome exposes document.modelContext; earlier builds and other tools use navigator.modelContext.
(function () {
  var ctx = document.modelContext || navigator.modelContext;
  if (!ctx || !ctx.registerTool) return;
  var dataUrl = new URL('agent-data.json', document.currentScript.src), pending = null;
  function data() {
    pending = pending || fetch(dataUrl).then(function (r) { if (!r.ok) throw new Error('Could not load site data (' + r.status + ')'); return r.json(); })
      .catch(function (e) { pending = null; throw e; });
    return pending;
  }
  function tool(name, description, properties, required, pick) {
    var def = { name: name, description: description, annotations: { readOnlyHint: true },
      inputSchema: { type: 'object', properties: properties, required: required },
      execute: function (input) { return data().then(function (d) { return { content: [{ type: 'text', text: JSON.stringify(pick(d, input || {})) }] }; }); } };
    try { Promise.resolve(ctx.registerTool(def)).catch(function (e) { console.warn('WebMCP', name, e); }); } catch (e) { console.warn('WebMCP', name, e); }
  }
  tool('get_profile', 'Get who Utkarsh Pandey is: summary, current role and work history.', {}, [], function (d) { return d.profile; });
  tool('get_contact', 'Get the ways to reach Utkarsh Pandey: LinkedIn, contact section and resume link.', {}, [], function (d) { return d.contact; });
  tool('list_case_studies', 'List marketing case studies by Utkarsh Pandey with a summary and results. Use a slug with get_case_study for the full text.', {}, [], function (d) {
    return d.caseStudies.map(function (c) { return { slug: c.slug, name: c.name, summary: c.summary, results: c.results, url: c.url }; });
  });
  tool('get_case_study', 'Get one full case study: objective, audience, strategy and results.', { slug: { type: 'string', description: 'Slug from list_case_studies, for example "referral-program".' } }, ['slug'], function (d, input) {
    var hit = d.caseStudies.filter(function (c) { return c.slug === input.slug; })[0];
    if (!hit) throw new Error('Unknown slug. Available: ' + d.caseStudies.map(function (c) { return c.slug; }).join(', '));
    return hit;
  });
})();
