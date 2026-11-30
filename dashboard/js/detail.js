// The detail drawer: one protocol's record, the workings behind its implied value — the
// fitted curve, its category's offset and the three adjustments — the backtest band around
// it, the netting of its farm plan, and the plan itself, step by step.
(function () {
  'use strict';

  var A = window.RadarApp;
  var DATA = window.RADAR;
  var SIM = window.RadarSim;
  var bySlug = {};
  DATA.rows.forEach(function (r) { bySlug[r.slug] = r; });

  function fig(label, value) {
    return A.el('div', { class: 'fig' }, A.el('span', null, label), A.el('b', null, value));
  }

  // A factor's bar: the factor drawn against the strongest value the model allows for it.
  function bar(value, max) {
    var pct = Math.max(3, Math.min(100, (value / max) * 100));
    var wrap = A.el('div', { class: 'bar' });
    var fill = A.el('i', null);
    fill.style.width = pct + '%';
    wrap.appendChild(fill);
    return wrap;
  }

  function workingLine(label, factorText, factorValue, max) {
    return A.el('div', null,
      A.el('div', { class: 'line' }, A.el('span', null, label), A.el('b', null, factorText)),
      bar(factorValue, max));
  }

  function plainLine(label, valueText) {
    return A.el('div', { class: 'line' }, A.el('span', null, label), A.el('b', null, valueText));
  }

  function open(slug) {
    var row = bySlug[slug];
    if (!row) return;
    var m = row.model;
    var plan = row.plan;
    var fit = DATA.fit;
    var bt = DATA.backtest;
    var drawer = document.getElementById('drawer');
    var scrim = document.getElementById('scrim');
    drawer.textContent = '';

    var badge = row.on_watchlist
      ? A.el('span', { class: 'badge badge-watch' }, 'On the house watchlist')
      : A.el('span', { class: 'badge badge-early' }, 'Early find, below the $50M floor');
    var close = A.el('button', { class: 'close', type: 'button', 'aria-label': 'Close detail' }, '×');
    close.addEventListener('click', shut);
    drawer.appendChild(close);
    drawer.appendChild(A.el('h2', null, row.name));
    var sub = A.el('p', { class: 'sub' },
      (row.category || 'Uncategorised') + ' · rank #' + row.rank + ' of ' + DATA.rows.length + ' · ');
    sub.appendChild(badge);
    if (row.flags && row.flags.length > 0) {
      sub.appendChild(document.createTextNode(' '));
      sub.appendChild(A.el('span', { class: 'badge badge-flag' }, row.flags.join(' · ')));
    }
    drawer.appendChild(sub);

    var figs = A.el('div', { class: 'figs' },
      fig('Implied value', A.fmtUsd(row.implied_value_usd)),
      fig('TVL (snapshot)', A.fmtUsd(row.tvl_usd)),
      fig('7d TVL change', A.fmtPct(row.change_7d)),
      fig('Tracked, no token', A.fmtAge(row.age_days)));
    drawer.appendChild(figs);

    drawer.appendChild(A.el('h3', null, 'Why this value'));
    var workings = A.el('div', { class: 'workings' });
    workings.appendChild(plainLine('TVL (snapshot)', A.fmtUsd(row.tvl_usd)));
    workings.appendChild(plainLine(
      'Size curve — $' + fit.base_usd + ' × TVL^' + fit.slope.toFixed(2) + ', fitted on ' + fit.comps + ' traded launches',
      A.fmtUsd(m.curve_base_usd / Math.pow(10, m.category_offset_dex))));
    workings.appendChild(workingLine(
      'Category offset — ' + (row.category || 'Uncategorised') + ', from ' + m.category_sample + ' traded launch' + (m.category_sample === 1 ? '' : 'es'),
      A.fmtMultiple(m.category_offset_multiple), m.category_offset_multiple, 2));
    workings.appendChild(plainLine('Curve value with the offset in', A.fmtUsd(m.curve_base_usd)));
    workings.appendChild(workingLine(
      'Momentum — TVL ' + A.fmtPct(row.change_7d) + ' over 7 days',
      A.fmtFactor(m.momentum_factor), m.momentum_factor, 1.27));
    workings.appendChild(workingLine(
      'Track record — ' + A.fmtAge(row.age_days) + ' with no token recorded',
      A.fmtFactor(m.track_factor), m.track_factor, 1));
    workings.appendChild(workingLine(
      'Breadth — live on ' + m.chain_count + ' chain' + (m.chain_count === 1 ? '' : 's'),
      A.fmtFactor(m.breadth_factor), m.breadth_factor, 1.2));
    workings.appendChild(A.el('div', { class: 'line total' },
      A.el('span', null, 'Implied value of a launch'), A.el('b', null, A.fmtUsd(row.implied_value_usd))));
    workings.appendChild(plainLine(
      'Backtest band — ÷/× ' + bt.median_multiple.toFixed(2) + ', the blind test\u2019s median error',
      A.fmtUsd(row.band_low_usd) + ' – ' + A.fmtUsd(row.band_high_usd)));
    drawer.appendChild(workings);

    drawer.appendChild(A.el('h3', null, 'The netting'));
    var netting = A.el('div', { class: 'workings' });
    netting.appendChild(plainLine('Capital the plan deploys', A.fmtMoney(plan.deployed_usd)));
    netting.appendChild(plainLine('Cash costs — the plan\u2019s gas, summed', A.fmtMoney(plan.cash_cost_usd)));
    netting.appendChild(plainLine('Yield forgone on that capital', A.fmtMoney(plan.hurdle_usd)));
    netting.appendChild(plainLine('Expected take at the band\u2019s low end', A.fmtMoney(plan.expected_take_usd)));
    var netLine = A.el('div', { class: 'line total' },
      A.el('span', null, 'Net of the plan'),
      A.el('b', null, A.fmtMoney(plan.net_usd)));
    netting.appendChild(netLine);
    var verdictLine = A.el('p', { class: 'verdict-line' },
      A.el('span', { class: 'verdict verdict-' + plan.verdict.toLowerCase() }, plan.verdict),
      plan.verdict === 'FARM'
        ? ' The take covers the whole cost at least twice over, even at the band\u2019s low end.'
        : plan.verdict === 'THIN'
          ? ' The take covers the costs at the low end, but with little to spare.'
          : ' The take does not cover the plan\u2019s costs at the low end.');
    netting.appendChild(verdictLine);
    if (SIM.isActive()) {
      var eff = SIM.effective(row);
      var simLine = A.el('p', { class: 'verdict-line' },
        A.el('span', { class: 'verdict verdict-' + eff.verdict.toLowerCase() }, eff.verdict),
        ' At your what-if settings (' +
          (SIM.state.capital === null ? 'the plan\u2019s own capital' : A.fmtMoney(SIM.state.capital) + ' of capital') +
          ', a ' + SIM.state.share + '% airdrop share) this plan nets ' + A.fmtMoney(eff.net_usd) + '.');
      netting.appendChild(simLine);
    }
    drawer.appendChild(netting);

    drawer.appendChild(A.el('h3', null, 'What the plan nets at other sizes'));
    var sens = A.el('table', { class: 'sens' });
    var sHead = A.el('tr', null, A.el('th', null, 'Capital \\ share'));
    SIM.SHARES.forEach(function (s) { sHead.appendChild(A.el('th', { class: 'num' }, s + '%')); });
    sens.appendChild(A.el('thead', null, sHead));
    var sBody = A.el('tbody', null);
    SIM.CAPITALS.forEach(function (cap) {
      var tr = A.el('tr', null, A.el('td', { class: 'cap' }, A.fmtMoney(cap)));
      SIM.SHARES.forEach(function (s) {
        var cell = SIM.planAt(row, cap, s);
        var cls = 'num sens-' + cell.verdict.toLowerCase();
        if (SIM.state.capital === cap && SIM.state.share === s) cls += ' sel';
        tr.appendChild(A.el('td', { class: cls }, A.fmtMoney(cell.net_usd)));
      });
      sBody.appendChild(tr);
    });
    sens.appendChild(sBody);
    drawer.appendChild(sens);
    drawer.appendChild(A.el('p', { class: 'honest' },
      'Each cell re-nets this row\u2019s own plan at that capital and that airdrop share: the take ' +
      'scales with both, the yield forgone scales with capital, the plan\u2019s gas does not move. ' +
      'The board\u2019s published net above is the same computation at the plan\u2019s own ' +
      A.fmtMoney(plan.deployed_usd) + ' and a 10% share. Real allocations tier and cap, so read ' +
      'the far corner as a direction, not a promise.'));

    drawer.appendChild(A.el('h3', null, 'Chains'));
    var chips = A.el('div', { class: 'chips' });
    row.chains.forEach(function (c) { chips.appendChild(A.el('span', { class: 'chip' }, c)); });
    if (row.chains.length === 0) chips.appendChild(A.el('span', { class: 'chip' }, 'Chain not recorded'));
    drawer.appendChild(chips);

    drawer.appendChild(A.el('h3', null, 'The farm plan'));
    var planList = A.el('ol', { class: 'plan' });
    row.farm_steps.forEach(function (s) { planList.appendChild(A.el('li', null, s)); });
    drawer.appendChild(planList);

    drawer.appendChild(A.el('p', { class: 'honest' },
      'DefiLlama records no token for ' + row.name + ' as of ' + DATA.as_of + '. That is a record, not proof: ' +
      'a protocol can issue or record a token at any time, and this board never predicts that it will. ' +
      'The implied value is what a launch would be worth if the protocol\u2019s record stayed as it is, ' +
      'and the band around it is the error the model earned in its blind test — not a promise.'));
    drawer.hidden = false;
    scrim.hidden = false;
  }

  // hide() only touches the DOM, so the hash router can call it without fighting the URL;
  // shut() is the user-facing close, which also drops the #detail link that opened the drawer.
  function hide() {
    document.getElementById('drawer').hidden = true;
    document.getElementById('scrim').hidden = true;
  }

  function shut() {
    hide();
    if (location.hash.indexOf('detail=') !== -1) history.pushState(null, '', location.pathname + location.search);
  }

  function init() {
    document.getElementById('scrim').addEventListener('click', shut);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  }

  A.detail = { open: open, shut: shut, hide: hide, init: init };
})();
