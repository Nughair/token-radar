// The what-if engine: the board's netting, re-run live at the reader's own capital and
// airdrop share. Every figure comes from the row's own published plan — the take scales
// with the wallet's capital and with the airdrop's share of the launch, the Treasury-bill
// yield forgone scales with the capital, and the plan's gas does not move, because gas is
// charged per wallet, not per dollar. The verdict rule is the model's own (constants in
// the data): FARM when the take covers the whole cost farm_margin times over, THIN when
// the net is positive but thinner, SKIP when the take does not cover the costs.
//
// The board's published netting is one point of this grid: the plan's own capital at a
// 10% airdrop share, which is where the model's stated wallet share sits. At that point
// this module returns the published plan untouched, so the board never flickers between
// two roundings of the same figures.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var CAPITALS = [100, 500, 1000, 10000, 100000];
  var SHARES = [5, 10, 20];
  var state = { capital: null, share: 10 };
  var onChange = function () {};

  function isActive() {
    return state.capital !== null || state.share !== 10;
  }

  // One row's plan re-netted at a capital and an airdrop share, from its published figures.
  function planAt(row, capital, share) {
    var p = row.plan;
    var k = capital / p.deployed_usd;
    var take = p.expected_take_usd * k * (share / 10);
    var hurdle = p.hurdle_usd * k;
    var cash = p.cash_cost_usd;
    var net = take - cash - hurdle;
    var verdict = take >= DATA.constants.farm_margin * (cash + hurdle) ? 'FARM' : net > 0 ? 'THIN' : 'SKIP';
    return {
      capital: capital,
      share: share,
      cash_cost_usd: cash,
      hurdle_usd: hurdle,
      expected_take_usd: take,
      net_usd: net,
      verdict: verdict,
    };
  }

  // What the board and the drawer display for a row right now.
  function effective(row) {
    if (!isActive()) return row.plan;
    return planAt(row, state.capital === null ? row.plan.deployed_usd : state.capital, state.share);
  }

  function money(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
  }

  function note() {
    var el = document.getElementById('sim-note');
    if (!el) return;
    if (!isActive()) {
      el.textContent = 'Showing the board\u2019s own netting: each plan at its own capital, the model\u2019s stated wallet share.';
      el.classList.remove('on');
      return;
    }
    var cap = state.capital === null ? 'each plan\u2019s own capital' : money(state.capital) + ' of capital per farm';
    el.textContent = 'Showing a what-if: every plan re-netted at ' + cap + ' and a ' + state.share +
      '% airdrop share. Pick \u201CPlan\u2019s own\u201D and 10% to return to the published board.';
    el.classList.add('on');
  }

  function mark(groupId, attr, value) {
    document.querySelectorAll('#' + groupId + ' button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute(attr) === value);
    });
  }

  function init(changeHandler) {
    onChange = changeHandler;
    document.querySelectorAll('#capital-group button').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-capital');
        state.capital = v === 'own' ? null : Number(v);
        mark('capital-group', 'data-capital', v);
        note();
        onChange();
      });
    });
    document.querySelectorAll('#share-group button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.share = Number(b.getAttribute('data-share'));
        mark('share-group', 'data-share', b.getAttribute('data-share'));
        note();
        onChange();
      });
    });
    note();
  }

  window.RadarSim = {
    CAPITALS: CAPITALS,
    SHARES: SHARES,
    state: state,
    isActive: isActive,
    planAt: planAt,
    effective: effective,
    init: init,
  };
})();
