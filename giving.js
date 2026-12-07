Promise.all([
  fetch('metrics.json').then(r => r.json()),
  fetch('ncf_orgs.json').then(r => r.json()).catch(() => []),
  fetch('categories.json').then(r => r.json()).catch(() => ({ tags: {}, research: {} }))
])
  .then(([baseOrgs, ncfOrgs, catData]) => {
    let orgs = baseOrgs.concat(ncfOrgs);
    let showAll = false;          // false = NCF grantees only
    let otherLoaded = false;
    let sortMode = 'ncf';
    let regionFilter = 'all', popFilter = 'all', minSpend = 0, countryFilter = '', catFilter = 'all', ecfaOnly = false, picksOnly = false;
    // Proof metrics: the three numbers that show whether work in each category is actually working
    // Cam's own list: EIN -> note shown on the card
    const PICKS = {
      '232836648': 'Your list: HOPE International (Lancaster, PA), Christian microfinance and savings groups. Full 990 data not loaded yet; run build_details.py on your Mac to add it.',
      '460995331': 'Your list: Zambia Project. Confirm this is the right one (this EIN is the Zambia Project working on churches and villages in Western Province).',
      '204002786': 'Your list: Forgotten Voices, Southern Africa. Its board voted to close as of Aug 31, 2024 for lack of funding, so confirm it is still operating before giving.',
      '911886289': 'Your list: ICM (International Care Ministries), Philippines, Uganda, Guatemala. Friend of the leader, can absorb money, reports data.',
      '541256309': 'Your list: Entrust, Richard Beaumont. Mercy ministry needs attached to church-planting.',
      '411720155': 'Your list: Venture. Not for their grant-giving, for meals. Confirm this is the right Venture.',
      '954630328': 'Your list: Fountain of Hope. Confirm this is the right one (this Georgia organization focuses on food, knowledge and the Word).'
    };
    const PROOF = {
      mnch: { name: 'Maternal, newborn and child health', m: [
        ['skilled_birth', 'Births attended by a skilled provider, and prenatal visits per mother', 'R'],
        ['complications', 'Maternal complication rate (for example hemorrhage) and maternal deaths', 'B'],
        ['prenatal4', 'Enrolled mothers completing at least four prenatal visits', 'A']] },
      nutrition: { name: 'Nutrition (pregnancy through age two)', m: [
        ['recovery', 'Recovery rate for children treated for acute malnutrition (Sphere standard is above 75%)', 'R'],
        ['default_rate', 'Default rate (children who drop out of treatment)', 'B'],
        ['growth', 'Enrolled children weighed and measured on schedule, and the share gaining adequately', 'A']] },
      wash: { name: 'Safe water and sanitation', m: [
        ['water_working', 'Water points or filters still working (or uptime), with the method stated', 'R'],
        ['monitoring', 'How often points are checked and how fast repairs happen', 'B'],
        ['water_quality', 'Water quality test results (for example coliform or E. coli)', 'B']] },
      medical: { name: 'Medical missions and clinics', m: [
        ['patients_treated', 'Patients treated or procedures performed', 'R'],
        ['followup', 'Share of patients followed up at 30 days or 6 months', 'B'],
        ['local_trained', 'Local clinicians trained or mentored', 'B']] },
      microfinance: { name: 'Microloans and savings', m: [
        ['par30', 'Portfolio at risk over 30 days', 'R'],
        ['repayment', 'Loan repayment rate', 'R'],
        ['active_clients', 'Borrowers or savers still active after 12 months', 'B']] },
      livelihoods: { name: 'Livelihoods and job creation', m: [
        ['still_working', 'Participants running a business or employed after 12 months', 'R'],
        ['income_change', 'Change in household income from baseline', 'B'],
        ['completion', 'Participants completing training or coaching', 'B']] },
      ece: { name: 'Early childhood and basic education', m: [
        ['reading', 'Children tested at start and end of year on a simple reading assessment', 'R'],
        ['attendance', 'Average attendance rate, reported separately for girls', 'B'],
        ['advancing', 'Students returning or advancing the next year', 'B']] },
      orphan: { name: 'Orphan care and family strengthening', m: [
        ['family_care', 'Children placed in or kept in family-based care', 'R'],
        ['permanency', 'Share of reunified or preserved families still together after 12 months', 'A'],
        ['cost_child', 'Cost per child compared with residential care', 'B']] },
      homeless: { name: 'Homeless shelters and housing', m: [
        ['exits_housing', 'Guests who exit to permanent housing', 'R'],
        ['housing_kept', 'Share still housed 12 months later', 'R'],
        ['graduates', 'Program graduates, with the number who entered', 'B']] },
      addiction: { name: 'Addiction recovery and prison reentry', m: [
        ['completion', 'Completion rate (intakes to graduates)', 'R'],
        ['sobriety', 'Graduates sober at 12 months, and how many were reached', 'R'],
        ['return', 'Employment, return to treatment, or return to custody against a comparison', 'B']] },
      trafficking: { name: 'Anti-trafficking', m: [
        ['prevalence', 'Prevalence of trafficking in the area before and after, independently measured', 'R'],
        ['safe_housing', 'Survivors in safe, stable housing at 6 and 12 months', 'A'],
        ['outcome_tool', 'Survivor progress on a standard outcome tool', 'B']] },
      disaster: { name: 'Disaster relief', m: [
        ['assisted', 'People or households assisted', 'R'],
        ['rebuilt', 'Homes repaired or rebuilt', 'B'],
        ['response_time', 'Days from the disaster to first aid', 'B']] },
      evangelism: { name: 'Evangelism and discipleship', m: [
        ['followed_up', 'New believers followed up in discipleship, not only decisions', 'R'],
        ['trained', 'Believers trained to share their faith or start a community', 'B'],
        ['communities', 'New faith communities started', 'B']] },
      pastor_training: { name: 'Pastor and leader training', m: [
        ['graduates', 'Pastors and leaders who graduated, and how many enrolled', 'R'],
        ['trainers', 'Trainers multiplied (graduates who now train others)', 'B'],
        ['still_leading', 'Graduates still leading a church after one to two years', 'A']] },
      church_planting: { name: 'Church planting', m: [
        ['survival', 'Plants still operating at four years', 'R'],
        ['daughter', 'Plants that started a daughter church within five years', 'B'],
        ['self_sufficient', 'Plants financially self-sufficient', 'B']] },
      bible: { name: 'Bible translation and Scripture', m: [
        ['languages', 'Languages with active translation work', 'R'],
        ['completed', 'Translations completed or launched (New Testament or full Bible)', 'R'],
        ['national_led', 'Share of the work led by national translators', 'B']] },
      schools: { name: 'Christian schools and colleges', m: [
        ['graduation', 'Graduation rate', 'R'],
        ['retention', 'Retention or persistence to the next year', 'B'],
        ['after', 'Share of graduates in college, work or ministry afterward', 'B']] },
      mentoring: { name: 'Youth mentoring and ministry', m: [
        ['match_length', 'Average length of mentoring relationships', 'R'],
        ['improvement', 'Improvement from baseline to follow-up on youth outcomes', 'B'],
        ['kids_known', 'Young people known by name by a leader', 'B']] },
      pregnancy: { name: 'Pregnancy and family support', m: [
        ['education', 'Clients completing prenatal or parenting education', 'R'],
        ['connected', 'Clients still connected to support after six months', 'A'],
        ['satisfaction', 'Client satisfaction', 'B']] },
      food: { name: 'Food and hunger relief', m: [
        ['cost_meal', 'Cost per meal', 'R'],
        ['fresh', 'Share of fresh or healthy food', 'B'],
        ['food_secure', 'Households reporting improved food security', 'A']] }
    };
    const TIER = { R: 'Key metric', B: 'Bonus', A: 'Ask the ministry' };
    const catTags = (catData && catData.tags) || {}, catRes = (catData && catData.research) || {};
    function proofHtml(org) {
      const pk = PICKS[String(org.ein)] ? '<div class="back-sec"><p class="unavailable-note"><b>' + esc(PICKS[String(org.ein)]) + '</b></p></div>' : '';
      return pk + proofCore(org);
    }
    function proofCore(org) {
      const t = catTags[String(org.ein)]; if (!t || !PROOF[t.cat]) return '';
      const P = PROOF[t.cat], r = catRes[String(org.ein)] || {};
      let have = 0, keyHave = 0, keyN = 0;
      const rows = P.m.map(([id, label, tier]) => {
        const x = r[id]; if (x) have++;
        if (tier === 'R') { keyN++; if (x) keyHave++; }
        return '<li><span class="proof-tier proof-' + tier + '">' + TIER[tier] + '</span><b>' + esc(label) + '</b><br>' + (x ? esc(x.v) + (x.year ? ' (' + esc(x.year) + ')' : '') + (x.url ? ' <a href="' + esc(x.url) + '" target="_blank" rel="noopener">source</a>' : '') : '<span class="proof-na">Not published by the organization</span>') + '</li>';
      }).join('');
      return '<div class="back-sec"><h3>Proof it works: ' + esc(P.name) + '</h3><ul class="proof-list">' + rows + '</ul><p class="unavailable-note">' + keyHave + ' of ' + keyN + ' key metrics and ' + have + ' of 3 in all reported. Category is suggested from the organization\'s own descriptions, so check it fits. Published numbers usually cover people who finished a program, so ask how many started.</p></div>';
    }

    let shownCount = 60;          // cards rendered; "Show more" raises it
    const PAGE = 60;
    const showAllBox = document.getElementById('show-all-orgs');

    const list       = document.getElementById('org-list');
    const input      = document.getElementById('donation');
    const search     = document.getElementById('search');
    const hideBox    = document.getElementById('hide-unavailable');
    const hideEstBox = document.getElementById('hide-estimates');
    const christianBox = document.getElementById('christian-only');
    const causeGrid  = document.getElementById('cause-grid');

    let currentCause    = 'all';
    let currentSearch   = '';
    let hideUnavailable = false;
    let hideEstimates   = false;
    let christianOnly   = false;

    // ── Lookup maps ─────────────────────────────────────
    const tagClass = {
      food_security:'tag-food', workforce_dev:'tag-jobs', housing:'tag-housing',
      missions:'tag-missions', recovery:'tag-recovery', international_aid:'tag-international',
      health:'tag-health', education:'tag-education', disaster_relief:'tag-disaster',
      community:'tag-community', environment:'tag-environment', animal_welfare:'tag-animals',
      arts_culture:'tag-arts',
    };
    const tagLabel = {
      food_security:'Food', workforce_dev:'Jobs', housing:'Housing',
      missions:'Missions', recovery:'Recovery', international_aid:'International',
      health:'Health', education:'Education', disaster_relief:'Disaster Relief',
      community:'Community', environment:'Environment', animal_welfare:'Animals',
      arts_culture:'Arts & Culture',
    };
    const tileIcon = {
      food_security:'🌾', workforce_dev:'💼', housing:'🏠', missions:'✝️',
      recovery:'🌱', international_aid:'🌍', health:'❤️', education:'📚',
      disaster_relief:'⚡', community:'🤝', environment:'🌿', animal_welfare:'🐾',
      arts_culture:'🎨',
    };

    // ── Helpers ──────────────────────────────────────────
    function fmtRev(v) {
      if (!v) return null;
      if (v >= 1e9) return '$' + (v/1e9).toFixed(1) + 'B';
      if (v >= 1e6) return '$' + (v/1e6).toFixed(1) + 'M';
      if (v >= 1e3) return '$' + Math.round(v/1e3) + 'K';
      return '$' + v.toLocaleString();
    }

    function fmtNum(n, dec = 1) {
      return n.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    }

    function confBadge(org) {
      if (org.confidence === 'high')   return `<span class="badge-verified">✓ Verified</span>`;
      if (org.confidence === 'medium') return `<span class="badge-published">Sourced</span>`;
      if (org.confidence === 'low')    return `<span class="badge-estimate">~ Estimate</span>`;
      return '';
    }

    function impactText(org, donation) {
      if (org.impact_per_100_usd < 1 && org.cost_per_outcome_usd) {
        const pct  = (donation / org.cost_per_outcome_usd) * 100;
        const desc = org.impact_description || 'one outcome';
        if (pct >= 100) {
          const n = Math.floor(pct / 100);
          return `fully funds <strong>${n} ${n === 1 ? 'person' : 'people'}</strong> — ${desc}`;
        }
        const cost = Math.round(org.cost_per_outcome_usd).toLocaleString();
        return `funds <strong>${fmtNum(pct, 1)}%</strong> of ${desc} (full cost ~$${cost})`;
      }
      const n = (donation / 100) * org.impact_per_100_usd;
      return `provides approximately <strong>${Math.round(n).toLocaleString()} ${org.primary_metric_unit}</strong>`;
    }

    // ── Cause tiles ──────────────────────────────────────
    function buildCauseTiles() {
      causeGrid.innerHTML = Object.keys(tagLabel).map(cause => {
        const n = orgs.filter(o => !o.pass_through && (showAll || o.ncf) && o.cause === cause).length;
        return `
          <button class="cause-tile${cause===currentCause?' active':''}" data-cause="${cause}">
            <span class="tile-circle"><span class="tile-icon">${tileIcon[cause]}</span></span>
            <span class="tile-name">${tagLabel[cause]}</span>
            <span class="tile-count">${n} org${n!==1?'s':''}</span>
          </button>`;
      }).join('');

      causeGrid.querySelectorAll('.cause-tile').forEach(tile => {
        tile.addEventListener('click', () => {
          const next = tile.dataset.cause === currentCause ? 'all' : tile.dataset.cause;
          setActiveCause(next);
          shownCount = PAGE;
          display(Number(input.value));
          document.getElementById('browse').scrollIntoView({behavior:'smooth', block:'start'});
        });
      });
    }

    function setActiveCause(cause) {
      currentCause = cause;
      causeGrid.querySelectorAll('.cause-tile').forEach(t =>
        t.classList.toggle('active', t.dataset.cause === cause));
      document.querySelectorAll('.filter[data-cause]').forEach(b =>
        b.classList.toggle('active', b.dataset.cause === cause));
    }


    // ── Card building ────────────────────────────────────
    function esc(v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, c =>
        ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }
    const pct0   = x => (x == null ? 'n/a' : Math.round(x * 100) + '%');
    const num0   = x => (x == null ? 'n/a' : Number(x).toLocaleString());
    const money0 = x => (x == null ? 'n/a' : fmtRev(x) || '$0');
    function safeUrl(u) {
      if (!u) return null;
      u = String(u).trim();
      if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
      try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch (e) { return null; }
    }
    function tile(label, value, sub) {
      return `<div class="dt"><div class="dt-val">${value}</div><div class="dt-lab">${label}</div>${sub ? `<div class="dt-sub">${sub}</div>` : ''}</div>`;
    }
    function check(label, v) {
      const cls = v === true ? 'ck-yes' : v === false ? 'ck-no' : 'ck-na';
      const sym = v === true ? '✓' : v === false ? '✗' : '–';
      return `<li class="${cls}"><span class="ck-sym">${sym}</span>${label}</li>`;
    }

    // Many filings are typed in ALL CAPS. Show those in sentence case; trim long text.
    function tidy(s, max) {
      s = String(s || '').trim();
      if (s && s === s.toUpperCase()) {
        s = s.toLowerCase().replace(/(^|[.!?:]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
        // restore common proper nouns that lowercasing flattened
        s = s.replace(/\b(god|jesus|christ|christian|christians|christmas|lord|savior|bible|gospel|holy spirit|american|america|africa|african|asia|asian|india|haiti|china|israel|ukraine|sudan|mexico|latin america|u\.s\.|usa|ncf|ecfa)\b/g,
          w => w.replace(/(^|\s)([a-z])/g, (m, sp, c) => sp + c.toUpperCase()).replace('U.s.', 'U.S.').replace('Usa', 'USA').replace('Ncf', 'NCF').replace('Ecfa', 'ECFA'));
      }
      if (max && s.length > max) {
        s = s.slice(0, max);
        s = s.replace(/\s+\S*$/, '') + '…';
      }
      return s;
    }

    function hasImpact(org) { return org.data_available !== false && !!org.impact_per_100_usd; }

    // Part of the back we can show immediately from the main data file
    function backBase(org) {
      let h = '';
      if (org.ncf) {
        const rank = org.ncf_rank
          ? `Ranked <strong>#${org.ncf_rank.toLocaleString()}</strong> of ${org.ncf_rank_of.toLocaleString()} organizations NCF has granted to.` : '';
        h += `<div class="back-sec"><h3>National Christian Foundation</h3>
          <p>${rank} NCF has granted <strong>${money0(org.ncf_total_granted)}</strong> in total
          (${org.ncf_years_seen} year${org.ncf_years_seen === 1 ? '' : 's'} of grants, latest ${org.ncf_latest_year}).
          ${org.ecfa ? '<span class="badge-ecfa">ECFA member</span>' : ''}</p></div>`;
      }
      return h;
    }

    function impactBack(org) {
      if (!hasImpact(org)) return '';
      const rel = org.reliability || '';
      const extra = org.source_detail || org.extraction_note || '';
      return `<div class="back-sec"><h3>Impact estimate</h3>
        ${rel ? `<p>${esc(rel)}</p>` : ''}${extra ? `<p class="source-detail">${esc(extra)}</p>` : ''}</div>`;
    }

    function detailHtml(d, org) {
      if (!d) {
        return `<div class="back-sec"><p class="unavailable-note">Full Form 990 details are not available for this organization yet.</p></div>`;
      }
      let h = '';
      if (d.xml && d.xml !== 'ok') {
        h += d.xml.indexOf('no e-filed') === 0
          ? `<div class="back-sec"><p class="unavailable-note">No Form 990 found in the IRS electronic filing archive. Churches and many religious ministries are not required to file one, so detailed spending figures are not public for this organization.</p></div>`
          : `<div class="back-sec"><p class="unavailable-note">This organization's latest Form 990 could not be read, so spending details are not shown.</p></div>`;
      }
      // Where it works and who it serves
      if (d.scope || d.regions || d.pops) {
        const rl = { sub_saharan_africa: 'Sub-Saharan Africa', middle_east_north_africa: 'Middle East and North Africa', south_asia: 'South Asia', east_asia: 'East Asia', southeast_asia: 'Southeast Asia', central_asia_caucasus: 'Central Asia and Caucasus', europe: 'Europe', latin_america: 'Latin America', caribbean: 'Caribbean', oceania: 'Oceania and Pacific' };
        const pl = { children_youth: 'Children and youth', orphans_vulnerable_children: 'Orphans and vulnerable children', women_girls: 'Women and girls', families: 'Families', refugees_immigrants: 'Refugees and immigrants', homeless: 'People experiencing homelessness', low_income: 'People in poverty', incarcerated: 'Prisoners and re-entry', veterans: 'Veterans and military', seniors: 'Seniors', disabilities: 'People with disabilities', addiction_recovery: 'People in addiction recovery', trafficking_abuse: 'Trafficking and abuse survivors', unreached_peoples: 'Unreached peoples', pastors_leaders: 'Pastors and church leaders', college_students: 'College students', native_american: 'Native and indigenous peoples' };
        const rows = [];
        const where = d.regions && d.regions.length ? d.regions.map(r => rl[r] || r).join(', ') + (d.countries && d.countries.length ? ' (' + d.countries.map(esc).join(', ') + ')' : '')
          : (d.scope === 'international' ? 'International, region not stated' : (d.scope === 'us' ? 'United States' + (org.state ? ' (based in ' + esc(org.state) + ')' : '') : ''));
        if (where) rows.push(tile('Where it works', where));
        if (d.pops && d.pops.length) rows.push(tile('Who it serves', d.pops.map(p => pl[p] || p).join(', ')));
        if (rows.length) h += `<div class="back-sec"><h3>Where and who</h3><div class="dt-grid">${rows.join('')}</div><p class="unavailable-note">Read from the organization's own mission and program descriptions. If it does not say, it is left blank.</p></div>`;
      }
      // Scorecard: how efficient with money, and how many people reached per dollar
      {
        const cl = esc(tagLabel[org.cause] || org.cause);
        const sc = [];
        if (d.eff_pct != null) sc.push(tile('Program spending share', pct0(d.program_ratio), 'better than ' + d.eff_pct + '% of ' + cl + ' organizations'));
        if (d.cost_pct != null && d.cost_to_raise != null) sc.push(tile('Cost to raise $1', '$' + d.cost_to_raise.toFixed(2), 'better than ' + d.cost_pct + '% of ' + cl + ' organizations'));
        if (d.health_score != null) sc.push(tile('Financial health', d.health_score + ' / 100', d.health_pct != null ? 'better than ' + d.health_pct + '% of ' + cl + ' organizations' : 'reserves and governance'));
        if (d.reach_cpp != null && d.reach_pct != null) sc.push(tile('Cost per person reached', money0(d.reach_cpp), 'lower than ' + d.reach_pct + '% of ' + cl + ' organizations'));
        if (sc.length) {
          h += `<div class="back-sec"><h3>Scorecard</h3><div class="dt-grid">${sc.join('')}</div>
            <p class="unavailable-note">Compared with other ${cl} organizations NCF has granted to. Financial health averages cash reserves (3 to 24 months of spending is best) and governance checks (audit, conflict-of-interest and whistleblower policies, audit committee, independent board).</p></div>`;
        }
        if (d.outcomes && d.outcomes.length) {
          h += `<div class="back-sec"><h3>Reported results</h3><ul class="progs">` + d.outcomes.map(o =>
            `<li><strong>${num0(o.count)} ${esc(o.label)}</strong> in the year${o.cost_each != null ? ` <span class="prog-cost">(about ${o.cost_each < 10 ? '$' + o.cost_each.toFixed(2) : money0(o.cost_each)} of program spending each${o.cost_pct != null ? '; lower than ' + o.cost_pct + '% of organizations reporting the same result' : ''})</span>` : ''}<br><span class="source-detail">${esc(tidy(o.from, 200))}</span></li>`).join('') +
            `</ul><p class="unavailable-note">Taken from the organization's own Form 990 and not audited. Cost is the program's spending divided by the count, so it is approximate.</p></div>`;
        }
        if (d.reach_cpp != null) {
          h += `<div class="back-sec"><h3>People reached, as the organization reports it</h3>
            <p>About <strong>${num0(d.reach_people)}</strong> people across its programs, or about <strong>${money0(d.reach_cpp)}</strong> of program spending per person${d.reach_conf === 'high' ? '' : ' (rough: several programs combined)'}.</p>
            <p class="unavailable-note">Counts come from the organization's own Form 990 and are not audited. This measures how many people were reached, not how much their lives changed.</p></div>`;
        }
      }
      // Efficiency
      if (d.program_ratio != null) {
        const p = d.program_ratio, a = d.admin_ratio || 0, f = d.fundraising_ratio || 0;
        const rest = Math.max(0, 1 - p - a - f);
        h += `<div class="back-sec"><h3>How it spends money <span class="h3-sub">${d.tax_year ? 'FY' + d.tax_year : ''}</span></h3>
          <div class="splitbar" title="Program / administration / fundraising">
            <span class="sb-prog" style="flex:${p}"></span><span class="sb-admin" style="flex:${a}"></span><span class="sb-fund" style="flex:${f}"></span>${rest > 0.005 ? `<span class="sb-rest" style="flex:${rest}"></span>` : ''}
          </div>
          <p class="splitkey"><span class="k-prog">Programs ${pct0(p)}</span><span class="k-admin">Administration ${pct0(d.admin_ratio)}</span><span class="k-fund">Fundraising ${pct0(d.fundraising_ratio)}</span></p>
          ${d.cost_to_raise != null && d.cost_pct == null ? `<div class="dt-grid">${tile('Cost to raise $1', '$' + d.cost_to_raise.toFixed(2))}</div>` : ''}</div>`;
      }
      // Financial health
      const fin = [];
      if (d.revenue != null) fin.push(tile('Revenue', money0(d.revenue)));
      if (d.expenses_total != null) fin.push(tile('Spending', money0(d.expenses_total)));
      if (d.reserve_months != null) fin.push(tile('Cash and investments', d.reserve_months >= 36 ? Math.round(d.reserve_months / 12) + ' yrs' : d.reserve_months + ' mo.', 'of spending on hand'));
      if (d.revenue_change != null) {
        const c = Math.round(d.revenue_change * 100);
        fin.push(tile('Revenue change', c > 500 ? 'Over +500%' : (c > 0 ? '+' : '') + c + '%', d.revenue_change_years.join(' to ')));
      }
      if (d.contrib_pct != null) fin.push(tile('From gifts and grants', pct0(d.contrib_pct), 'of revenue'));
      if (d.govt_pct != null && d.govt_pct > 0.005) fin.push(tile('Government funding', pct0(d.govt_pct), 'of revenue'));
      if (d.earned_pct != null && d.earned_pct > 0.005) fin.push(tile('Fees for services', pct0(d.earned_pct), 'of revenue'));
      if (d.assets != null) fin.push(tile('Assets', money0(d.assets), d.liabilities != null ? 'liabilities ' + money0(d.liabilities) : ''));
      if (fin.length) h += `<div class="back-sec"><h3>Financial health</h3><div class="dt-grid">${fin.join('')}</div></div>`;
      // People and governance
      const ppl = [];
      if (d.founded) ppl.push(tile('Founded', esc(d.founded)));
      if (d.employees != null) ppl.push(tile('Employees', num0(d.employees)));
      if (d.volunteers != null) ppl.push(tile('Volunteers', num0(d.volunteers)));
      if (d.board != null) ppl.push(tile('Board members', num0(d.board), d.board_independent != null ? d.board_independent + ' independent' + (d.independent_pct != null ? ' (' + pct0(d.independent_pct) + ')' : '') : ''));
      if (d.salaries_pct != null) ppl.push(tile('Staff pay and benefits', pct0(d.salaries_pct), 'of spending'));
      if (d.grants_paid && d.grants_pct != null && d.grants_pct > 0.005) {
        const fg = d.grants_foreign ? ', ' + money0(d.grants_foreign) + ' abroad' : '';
        ppl.push(tile('Grants to other organizations', money0(d.grants_paid), pct0(d.grants_pct) + ' of spending' + fg));
      }
      if (d.high_paid_staff) ppl.push(tile('Staff paid over $100K', num0(d.high_paid_staff)));
      if (d.top_pay != null) ppl.push(tile('Highest officer pay', money0(d.top_pay), esc(d.top_pay_title || '') + (d.top_pay_pct != null ? ' · ' + (d.top_pay_pct * 100).toFixed(1) + '% of spending' : '')));
      const flags = [];
      if (d.audited !== undefined) flags.push(check('Audited financial statements', d.audited));
      if (d.conflict_policy !== undefined) flags.push(check('Conflict-of-interest policy', d.conflict_policy));
      if (d.whistleblower_policy !== undefined) flags.push(check('Whistleblower policy', d.whistleblower_policy));
      if (d.audit_committee !== undefined) flags.push(check('Audit committee', d.audit_committee));
      if (ppl.length || flags.length) {
        h += `<div class="back-sec"><h3>People and governance</h3>${ppl.length ? `<div class="dt-grid">${ppl.join('')}</div>` : ''}${flags.length ? `<ul class="checks">${flags.join('')}</ul>` : ''}</div>`;
      }
      // Programs
      if (d.programs && d.programs.length) {
        h += `<div class="back-sec"><h3>Programs, in its own words</h3><ul class="progs">` +
          d.programs.slice(0, 3).map(p => `<li>${esc(tidy(p.desc, 330))}${p.expense ? ` <span class="prog-cost">(${money0(p.expense)} spent${d.expenses_program ? ', ' + pct0(p.expense / d.expenses_program) + ' of program spending' : ''})</span>` : ''}</li>`).join('') +
          `</ul></div>`;
      }
      if (d.mission) h += `<div class="back-sec"><h3>Mission</h3><p>${esc(tidy(d.mission, 420))}</p></div>`;
      return h;
    }

    function linksHtml(org, d) {
      const out = [];
      const site = safeUrl((d && d.website) || org.website);
      if (site) out.push(`<a href="${esc(site)}" target="_blank" rel="noopener">Website</a>`);
      const ein = String(org.ein || '').replace(/\D/g, '');
      if (ein) out.push(`<a href="https://projects.propublica.org/nonprofits/organizations/${ein}" target="_blank" rel="noopener">Full 990 filings (ProPublica)</a>`);
      return out.length ? `<p class="back-links">${out.join(' · ')}</p>` : '';
    }

    // Filing details load from small files split by the last digit of the EIN
    const shardCache = {};
    function loadShard(ein) {
      const k = String(ein || '').replace(/\D/g, '').padStart(9, '0').slice(-1);
      if (!shardCache[k]) shardCache[k] = fetch('details/d' + k + '.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
      return shardCache[k].then(m => m[String(ein).replace(/\D/g, '').padStart(9, '0')]);
    }

    function fillDetails(card) {
      if (card.dataset.filled) return;
      card.dataset.filled = '1';
      const org = card._org, slot = card.querySelector('.detail-slot');
      const done = d => { slot.innerHTML = proofHtml(org) + detailHtml(d, org) + impactBack(org) + linksHtml(org, d); };
      if (!org.ein) { done(null); return; }
      loadShard(org.ein).then(done);
    }

    function buildCard(org, donation) {
      const card = document.createElement('div');
      const impact = hasImpact(org);
      card.className = 'card flip-card' + (impact ? '' : ' card-unavailable');
      card._org = org;
      const tag = `<span class="tag ${tagClass[org.cause] || 'tag-community'}">${tagLabel[org.cause] || esc(org.cause)}</span>`;
      const chip = org.ncf_rank
        ? `<span class="ncf-chip" title="Rank among ${org.ncf_rank_of.toLocaleString()} organizations NCF has granted to, 2013 to 2024">NCF #${org.ncf_rank.toLocaleString()}</span>` : '';
      const pickChip = PICKS[String(org.ein)] ? '<span class="ecfa-chip" style="background:#E8A33D;color:#2b2b2b">On your list</span>' : '';
      const ecfaChip = org.ecfa ? '<span class="ecfa-chip" title="Accredited member of the Evangelical Council for Financial Accountability">ECFA member</span>' : '';
      let body;
      if (impact) {
        body = `<p>Your $${donation} ${impactText(org, donation)}</p>`;
      } else {
        let contact = '';
        if (org.website)    contact = `<p class="unavailable-note">Learn more at <a href="https://${esc(org.website)}" target="_blank" rel="noopener">${esc(org.website)}</a></p>`;
        else if (org.email) contact = `<p class="unavailable-note">Contact: <a href="mailto:${esc(org.email)}">${esc(org.email)}</a></p>`;
        const badge = org.church_exempt ? `<span class="badge-church">⛪ No 990 required</span>` : `<p class="unavailable-note">Impact estimate not available.</p>`;
        body = badge + contact;
      }
      card.innerHTML = `
        <div class="flip-card-inner">
          <div class="flip-card-front">
            <div class="card-header-row">${tag}${chip}${pickChip}${ecfaChip}<button class="flip-btn" aria-label="Show details">ⓘ</button></div>
            <h2>${org.name}</h2>${body}<button class="sl-btn" type="button">+ Shortlist</button>
          </div>
          <div class="flip-card-back">
            <div class="card-header-row">${tag}${confBadge(org)}<button class="flip-btn" aria-label="Back to summary">✕</button></div>
            <h2>${org.name}</h2>
            <button class="sl-btn" type="button">+ Shortlist</button><div class="back-body">${backBase(org)}<div class="detail-slot"><p class="unavailable-note">Loading filing details…</p></div></div>
          </div>
        </div>`;
      return card;
    }

    function flipCard(card) {
      const inner = card.querySelector('.flip-card-inner');
      const swap = () => {
        card.classList.toggle('flipped');
        if (card.classList.contains('flipped')) fillDetails(card);
      };
      if (!inner.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { swap(); return; }
      inner.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }], { duration: 170, easing: 'ease-in' })
        .onfinish = () => {
          swap();
          inner.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], { duration: 170, easing: 'ease-out' });
        };
    }

    // ── Display ──────────────────────────────────────────
    function display(donation) {
      list.innerHTML = '';

      let filtered = orgs.filter(org => {
        if (org.pass_through) return false;
        if (!showAll && !org.ncf && !PICKS[String(org.ein)] && !(ecfaOnly && org.ecfa)) return false;
        if (hideUnavailable && org.data_available === false) return false;
        if (hideEstimates && org.data_available !== false && org.confidence === 'low') return false;
        if (christianOnly && !org.is_christian) return false;
        if (currentCause !== 'all' && org.cause !== currentCause) return false;
        if (catFilter !== 'all') { const t = catTags[String(org.ein)]; if (!t || t.cat !== catFilter) return false; }
        if (ecfaOnly && !org.ecfa) return false;
        if (picksOnly && !PICKS[String(org.ein)]) return false;
        if (countryFilter && !(org.ctry && org.ctry.indexOf(countryFilter) !== -1)) return false;
        if (regionFilter === 'us' && (org.intl || (org.reg && org.reg.length))) return false;
        if (regionFilter === 'intl' && !org.intl) return false;
        if (regionFilter !== 'all' && regionFilter !== 'us' && regionFilter !== 'intl' && !(org.reg && org.reg.indexOf(regionFilter) !== -1)) return false;
        if (popFilter !== 'all' && !(org.pop && org.pop.indexOf(popFilter) !== -1)) return false;
        if (minSpend && !((org.annual_expenses_usd || 0) >= minSpend)) return false;
        if (currentSearch && !org.name.toLowerCase().includes(currentSearch)) return false;
        return true;
      });

      if (window.__wmStatus) window.__wmStatus(filtered.length);
      const nm = (a, b) => (a.name || '').localeCompare(b.name || '');
      const hi = o => hasImpact(o);
      filtered.sort((a, b) => {
        if (sortMode === 'name') return nm(a, b);
        if (sortMode === 'proof') {
          const pa = Object.keys(catRes[String(a.ein)] || {}).length, pb = Object.keys(catRes[String(b.ein)] || {}).length;
          if (pa !== pb) return pb - pa;
          const ea = a.eff_pct == null ? -1 : a.eff_pct, eb = b.eff_pct == null ? -1 : b.eff_pct;
          return eb - ea || nm(a, b);
        }
        if (sortMode === 'ncf') {
          const ra = a.ncf_rank || 1e9, rb = b.ncf_rank || 1e9;
          return ra - rb || nm(a, b);
        }
        if (sortMode === 'eff') {
          const pa = a.program_ratio, pb = b.program_ratio;
          if (pa == null && pb == null) return nm(a, b);
          if (pa == null) return 1;
          if (pb == null) return -1;
          return pb - pa || nm(a, b);
        }
        // impact per dollar
        if (hi(a) && !hi(b)) return -1;
        if (!hi(a) && hi(b)) return 1;
        if (!hi(a) && !hi(b)) return nm(a, b);
        return (b.impact_per_100_usd || 0) - (a.impact_per_100_usd || 0);
      });

      if (filtered.length === 0) {
        list.innerHTML = '<p style="color:#C2B69D;font-style:italic;padding:20px 0;">No organizations match your search.</p>';
        return;
      }

      const total = filtered.length;
      filtered.slice(0, shownCount).forEach(org => list.appendChild(buildCard(org, donation)));

      if (total > shownCount) {
        const more = document.createElement('button');
        more.className = 'show-more-btn';
        more.textContent = `Show more (${(total - shownCount).toLocaleString()} more organizations)`;
        more.addEventListener('click', () => { shownCount += PAGE; display(Number(input.value)); });
        list.appendChild(more);
      }
    }

    // ── Init ─────────────────────────────────────────────
    buildCauseTiles();
    display(100);

    // ── Shortlist ────────────────────────────────────────
    (function initShortlist() {
      const panel = document.getElementById('sl-panel');
      if (!panel) return;
      const body = document.getElementById('sl-body'), totalEl = document.getElementById('sl-total'), budgetIn = document.getElementById('sl-budget'), countEl = document.getElementById('sl-count');
      let sl = {}, budget = 500000;
      try { sl = JSON.parse(localStorage.getItem('gi_shortlist') || '{}') || {}; budget = Number(localStorage.getItem('gi_budget')) || 500000; } catch (e) { sl = {}; }
      budgetIn.value = budget;
      const key = o => String(o.ein || o.name);
      const save = () => { try { localStorage.setItem('gi_shortlist', JSON.stringify(sl)); localStorage.setItem('gi_budget', String(budget)); } catch (e) {} };
      const fmt = n => '$' + Math.round(n).toLocaleString();

      function syncButtons() {
        list.querySelectorAll('.flip-card').forEach(c => {
          const on = !!(c._org && sl[key(c._org)]);
          c.querySelectorAll('.sl-btn').forEach(b => { b.textContent = on ? '✓ On shortlist' : '+ Shortlist'; b.classList.toggle('on', on); });
        });
      }
      function render() {
        const ks = Object.keys(sl);
        countEl.textContent = ks.length;
        panel.classList.toggle('empty', !ks.length);
        body.innerHTML = '';
        let tot = 0;
        ks.forEach(k => {
          const r = sl[k]; tot += Number(r.amt) || 0;
          const row = document.createElement('div'); row.className = 'sl-row';
          const meta = [r.cause ? (tagLabel[r.cause] || r.cause).replace(/<[^>]*>/g, '') : '', r.ncf_rank ? 'NCF #' + r.ncf_rank.toLocaleString() : '', r.eff_pct != null ? 'program share better than ' + r.eff_pct + '%' : '', r.ecfa ? 'ECFA' : ''].filter(Boolean).join(' · ');
          row.innerHTML = '<div class="sl-name"><b>' + esc(r.name) + '</b><span>' + esc(meta) + '</span></div>' +
            '<label class="sl-amt">$<input type="number" min="0" step="1000" value="' + (Number(r.amt) || 0) + '" data-k="' + esc(k) + '"></label>' +
            '<button class="sl-x" type="button" data-k="' + esc(k) + '" aria-label="Remove">✕</button>';
          body.appendChild(row);
        });
        const left = budget - tot;
        totalEl.textContent = fmt(tot) + ' of ' + fmt(budget) + (left >= 0 ? ' (' + fmt(left) + ' left)' : ' (' + fmt(-left) + ' over)');
        totalEl.classList.toggle('over', left < 0);
        syncButtons();
      }
      list.addEventListener('click', e => {
        const b = e.target.closest('.sl-btn'); if (!b) return;
        const o = b.closest('.flip-card')._org, k = key(o);
        if (sl[k]) delete sl[k];
        else sl[k] = { name: tidy ? tidy(o.name) : o.name, ein: o.ein || '', cause: o.cause || '', ncf_rank: o.ncf_rank || null, eff_pct: o.eff_pct == null ? null : o.eff_pct, ecfa: !!o.ecfa, expenses: o.annual_expenses_usd || null, state: o.state || '', amt: 0 };
        save(); render();
      });
      body.addEventListener('input', e => { const i = e.target.closest('input[data-k]'); if (!i) return; sl[i.dataset.k].amt = Number(i.value) || 0; save(); render2(); });
      function render2() { let tot = 0; Object.keys(sl).forEach(k => { tot += Number(sl[k].amt) || 0; }); const left = budget - tot; totalEl.textContent = fmt(tot) + ' of ' + fmt(budget) + (left >= 0 ? ' (' + fmt(left) + ' left)' : ' (' + fmt(-left) + ' over)'); totalEl.classList.toggle('over', left < 0); }
      body.addEventListener('click', e => { const x = e.target.closest('.sl-x'); if (!x) return; delete sl[x.dataset.k]; save(); render(); });
      budgetIn.addEventListener('input', () => { budget = Number(budgetIn.value) || 0; save(); render2(); });
      document.getElementById('sl-even').addEventListener('click', () => { const ks = Object.keys(sl); if (!ks.length) return; const each = Math.floor(budget / ks.length / 1000) * 1000 || Math.floor(budget / ks.length); ks.forEach(k => { sl[k].amt = each; }); save(); render(); });
      document.getElementById('sl-clear').addEventListener('click', () => { sl = {}; save(); render(); });
      document.getElementById('sl-csv').addEventListener('click', () => {
        const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const rows = [['Organization', 'EIN', 'Cause', 'Impact category', 'Proof metric 1', 'Proof metric 2', 'Proof metric 3', 'NCF rank', 'Program share percentile', 'ECFA member', 'Annual expenses', 'Planned gift']];
        Object.keys(sl).forEach(k => { const r = sl[k]; const pt = catTags[String(r.ein)], PP = pt && PROOF[pt.cat], rr = catRes[String(r.ein)] || {}; rows.push([r.name, r.ein, r.cause, PP ? PP.name : '', ...[0, 1, 2].map(i => PP ? (rr[PP.m[i][0]] ? rr[PP.m[i][0]].v : 'Ask: ' + PP.m[i][1]) : ''), r.ncf_rank || '', r.eff_pct == null ? '' : r.eff_pct, r.ecfa ? 'Yes' : '', r.expenses || '', r.amt || 0]); });
        const blob = new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'giving-shortlist.csv'; document.body.appendChild(a); a.click(); a.remove();
      });
      document.getElementById('sl-toggle').addEventListener('click', () => panel.classList.toggle('open'));
      new MutationObserver(syncButtons).observe(list, { childList: true });
      render();
    })();

    // Flip cards (front summary / back detail)
    list.addEventListener('click', e => {
      const btn = e.target.closest('.flip-btn');
      if (!btn) return;
      const card = btn.closest('.flip-card');
      if (card) flipCard(card);
    });

    // Donation
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (!v || v < 1) return;
      display(v);
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') input.blur();
    });

    // Search
    search.addEventListener('input', () => {
      currentSearch = search.value.toLowerCase().trim();
      shownCount = PAGE;
      display(Number(input.value));
    });

    // Show all organizations (not just NCF grantees). Loads the extra file on first use.
    showAllBox.addEventListener('change', async () => {
      showAll = showAllBox.checked;
      if (showAll && !otherLoaded) {
        try {
          const other = await fetch('metrics_other.json').then(r => r.json());
          orgs = orgs.concat(other);
          otherLoaded = true;
        } catch (e) { showAll = false; showAllBox.checked = false; return; }
      }
      shownCount = PAGE;
      buildCauseTiles();
      display(Number(input.value));
    });

    // ── World map ────────────────────────────────────────
    (async function initMap() {
      const svg = document.getElementById('wm-svg');
      if (!svg) return;
      let map;
      try { map = await (await fetch('worldmap.json')).json(); } catch (e) { document.getElementById('world-map-block').hidden = true; return; }
      const REG = { sub_saharan_africa: 'Sub-Saharan Africa', middle_east_north_africa: 'Middle East and North Africa', south_asia: 'South Asia', east_asia: 'East Asia', southeast_asia: 'Southeast Asia', central_asia_caucasus: 'Central Asia and Caucasus', europe: 'Europe', latin_america: 'Latin America', caribbean: 'Caribbean', oceania: 'Oceania and Pacific', us: 'United States' };
      const tip = document.getElementById('wm-tip'), stage = svg.parentElement, status = document.getElementById('wm-status');
      const regSel = document.getElementById('region-filter');
      const isNcf = o => !o.pass_through && (showAll || o.ncf);
      const NS = 'http://www.w3.org/2000/svg';
      let selTerm = '', selReg = '';

      // how many (NCF) organizations name each country and each region
      function counts() {
        const c = {}, r = {};
        orgs.forEach(o => {
          if (!isNcf(o)) return;
          (o.ctry || []).forEach(t => { c[t] = (c[t] || 0) + 1; });
          (o.reg || []).forEach(t => { r[t] = (r[t] || 0) + 1; });
          if (!o.intl && !(o.reg && o.reg.length)) r.us = (r.us || 0) + 1;
        });
        return { c, r };
      }
      let cnt = counts();
      const level = n => n >= 60 ? 4 : n >= 20 ? 3 : n >= 6 ? 2 : n >= 1 ? 1 : 0;

      const sea = document.createElementNS(NS, 'path'); sea.setAttribute('d', map.sphere); sea.setAttribute('class', 'wm-sea'); svg.appendChild(sea);
      const paths = map.c.map(c => {
        const p = document.createElementNS(NS, 'path'); p.setAttribute('d', c.d); p.setAttribute('class', 'wm-c');
        p._c = c; svg.appendChild(p); return p;
      });

      let circleOn = false;
      let circlePath = null;
      if (map.circle) {
        circlePath = document.createElementNS(NS, 'path'); circlePath.setAttribute('d', map.circle); circlePath.setAttribute('class', 'wm-circle'); circlePath.style.display = 'none'; svg.appendChild(circlePath);
      }
      const circleBox = document.getElementById('wm-circle-toggle');
      if (circleBox) { if (!circlePath) circleBox.closest('label').hidden = true; else circleBox.addEventListener('change', () => { circlePath.style.display = circleBox.checked ? '' : 'none'; const n = document.getElementById('wm-circle-note'); if (n) n.hidden = !circleBox.checked; }); }

      function paint() {
        paths.forEach(p => {
          const c = p._c, n = c.t ? (cnt.c[c.t] || 0) : (c.r === 'us' ? (cnt.r.us || 0) : 0);
          let cls = 'wm-c';
          if (c.r === 'us') cls += ' l' + Math.max(1, level(n)) + ' has';
          else if (c.t && n) cls += ' l' + level(n) + ' has';
          else if (c.r) cls += ' reg has';
          if (selTerm && c.t === selTerm) cls += ' sel';
          else if (selReg && c.r === selReg && !selTerm) cls += ' selreg';
          p.setAttribute('class', cls);
        });
        document.querySelectorAll('.wm-chip').forEach(b => b.classList.toggle('on', b.dataset.r === selReg && !selTerm));
      }

      function apply(term, reg) {
        selTerm = term; selReg = reg;
        countryFilter = term;
        regionFilter = term ? 'all' : (reg || 'all');
        if (regSel) regSel.value = regionFilter === 'all' ? 'all' : (regSel.querySelector('option[value="' + regionFilter + '"]') ? regionFilter : 'all');
        shownCount = PAGE;
        paint();
        display(Number(input.value));
      }
      window.__wmStatus = function (n) {
        if (!selTerm && !selReg) { status.hidden = true; return; }
        const label = selTerm ? (map.c.find(c => c.t === selTerm) || {}).n || selTerm : REG[selReg];
        status.hidden = false;
        status.innerHTML = '';
        const t = document.createElement('span');
        t.textContent = n.toLocaleString() + ' organization' + (n === 1 ? '' : 's') + (selReg === 'us' && !selTerm ? ' based in the United States with no international region named' : ' working in ' + label);
        const b = document.createElement('button'); b.textContent = 'Clear'; b.addEventListener('click', () => apply('', ''));
        status.appendChild(t); status.appendChild(b);
      };

      // hover + click
      paths.forEach(p => {
        p.addEventListener('mousemove', e => {
          const c = p._c, n = c.t ? (cnt.c[c.t] || 0) : (c.r === 'us' ? (cnt.r.us || 0) : null);
          p.classList.add('hov');
          const reg = c.r ? REG[c.r] : '';
          tip.innerHTML = '<b>' + esc(c.n) + '</b>' + (reg && c.r !== 'us' ? '<br>' + esc(reg) : '') + (n != null ? '<br>' + n.toLocaleString() + ' organization' + (n === 1 ? '' : 's') + (c.r === 'us' ? ' (US only)' : '') : (c.r ? '<br>Click to see the region' : '<br>No organizations tagged'));
          const r = stage.getBoundingClientRect();
          tip.hidden = false;
          tip.style.left = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 6) + 'px';
          tip.style.top = (e.clientY - r.top + 14) + 'px';
        });
        p.addEventListener('mouseleave', () => { p.classList.remove('hov'); tip.hidden = true; });
        p.addEventListener('click', () => {
          const c = p._c;
          if (c.r === 'us') { apply('', selReg === 'us' ? '' : 'us'); return; }
          if (c.t && (cnt.c[c.t] || 0) > 0) { apply(selTerm === c.t ? '' : c.t, c.r); return; }
          if (c.r) apply('', selReg === c.r ? '' : c.r);
        });
      });

      // region chips
      const chips = document.getElementById('wm-regions');
      Object.keys(REG).forEach(k => {
        const b = document.createElement('button'); b.className = 'wm-chip'; b.dataset.r = k;
        b.innerHTML = esc(REG[k]) + '<span class="n">' + (cnt.r[k] || 0).toLocaleString() + '</span>';
        b.addEventListener('click', () => apply('', selReg === k && !selTerm ? '' : k));
        chips.appendChild(b);
      });

      // search: country or region
      const dl = document.getElementById('wm-places');
      const options = [];
      Object.keys(REG).forEach(k => options.push({ label: REG[k], term: '', reg: k }));
      map.c.filter(c => c.t).forEach(c => options.push({ label: c.n, term: c.t, reg: c.r }));
      options.sort((a, b) => a.label.localeCompare(b.label)).forEach(o => { const op = document.createElement('option'); op.value = o.label; dl.appendChild(op); });
      const sIn = document.getElementById('wm-search');
      function pick() {
        const q = sIn.value.trim().toLowerCase();
        if (!q) return;
        const hit = options.find(o => o.label.toLowerCase() === q) || options.find(o => o.label.toLowerCase().startsWith(q)) || options.find(o => o.label.toLowerCase().includes(q));
        if (hit) apply(hit.term, hit.reg);
      }
      sIn.addEventListener('change', pick);
      sIn.addEventListener('keydown', e => { if (e.key === 'Enter') pick(); });

      // keep the shading in step when the non-NCF toggle changes the list
      showAllBox.addEventListener('change', () => { setTimeout(() => { cnt = counts(); paint(); }, 600); });
      // the region dropdown clears any country chosen on the map
      if (regSel) regSel.addEventListener('change', () => { selTerm = ''; selReg = (regSel.value === 'all' || regSel.value === 'intl') ? '' : regSel.value; paint(); });
      paint();
    })();

    // Where / who / size filters
    [['region-filter', v => { regionFilter = v; countryFilter = ''; }], ['pop-filter', v => { popFilter = v; }], ['size-filter', v => { minSpend = Number(v); }], ['cat-filter', v => { catFilter = v; }]].forEach(([id, set]) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', e => { set(e.target.value); shownCount = PAGE; display(Number(input.value)); });
    });

    const picksBox = document.getElementById('picks-only');
    if (picksBox) picksBox.addEventListener('change', () => { picksOnly = picksBox.checked; shownCount = PAGE; display(Number(input.value)); });
    const ecfaBox = document.getElementById('ecfa-only');
    if (ecfaBox) ecfaBox.addEventListener('change', () => { ecfaOnly = ecfaBox.checked; shownCount = PAGE; display(Number(input.value)); });

    // Sort
    document.getElementById('sort-by').addEventListener('change', e => {
      sortMode = e.target.value;
      shownCount = PAGE;
      display(Number(input.value));
    });

    // Hide unavailable toggle
    hideBox.addEventListener('change', () => {
      hideUnavailable = hideBox.checked;
      display(Number(input.value));
    });

    // Hide estimates toggle
    hideEstBox.addEventListener('change', () => {
      hideEstimates = hideEstBox.checked;
      display(Number(input.value));
    });

    // Christian orgs only toggle
    christianBox.addEventListener('change', () => {
      christianOnly = christianBox.checked;
      display(Number(input.value));
    });

    // Filter pills
    document.querySelectorAll('.filter[data-cause]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.cause === currentCause ? 'all' : btn.dataset.cause;
        setActiveCause(next);
        shownCount = PAGE;
        display(Number(input.value));
      });
    });

    // Layout toggle
    const layoutBtn = document.getElementById('layout-btn');
    let layoutMode = 0;
    const icons  = ['⊞','▦','☰'];
    const titles = ['Switch to 2-column grid','Switch to 3-column grid','Switch to list view'];
    layoutBtn.addEventListener('click', () => {
      layoutMode = (layoutMode + 1) % 3;
      list.classList.remove('grid-layout','grid-layout-dense');
      if (layoutMode === 1) list.classList.add('grid-layout');
      if (layoutMode === 2) list.classList.add('grid-layout-dense');
      layoutBtn.textContent = icons[layoutMode];
      layoutBtn.title = titles[layoutMode];
      layoutBtn.classList.toggle('grid-active', layoutMode > 0);
    });

    // Back to top
    const backToTop = document.getElementById('back-to-top');
    window.addEventListener('scroll', () => {
      backToTop.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
