<?php declare(strict_types=1); ?>

<?php if ($for('analytics')): ?>
<template data-mg-view="condition-count"><li><span class="health-dot" style="background:__mg_color__"></span><!--mg:name--> <strong><!--mg:count--></strong> <span><!--mg:percent-->%</span></li></template>
<template data-mg-view="export"><button type="button" id="analytics-pdf" class="outline">Export PDF</button></template>
<template data-mg-view="health-chart"><div class="chart"><canvas id="site-health-chart" role="img" aria-label="Latest site condition; exact figures follow."></canvas></div></template>
<template data-mg-view="trend-chart"><div class="chart"><canvas id="health-trend-chart" role="img" aria-label="Monthly condition observations; exact figures are available in Chart data."></canvas></div></template>
<template data-mg-view="chart-row"><tr><td><!--mg:month--></td><!--mg:counts--><td><!--mg:visits--></td></tr></template>
<template data-mg-view="priority"><tr><td data-label="Site"><strong><!--mg:site--></strong><small><!--mg:date--></small><a href="#cluster/__mg_cluster__">Timeline</a></td><td data-label="Condition"><!--mg:condition--><small><!--mg:priority--></small><!--mg:trend--></td><td data-label="Next step"><strong><!--mg:action--></strong><p><a href="#report/__mg_report__"><!--mg:code--></a></p></td></tr></template>
<template data-mg-view="priorities"><div class="table-wrap"><table class="priority-table"><thead><tr><th>Site</th><th>Condition</th><th>Next step</th></tr></thead><tbody><!--mg:rows--></tbody></table></div></template>
<template data-mg-view="analytics"><!--mg:title-->
    <div class="analytics-tools"><a class="button outline" href="#clusters">Mangrove timeline</a><!--mg:pdf--></div>
    <details class="analytics-filter-panel"><summary>Filters <small><!--mg:selection--></small></summary>
    <form class="filters analytics-filters" id="analytics-filters" role="search">
      <label class="field"><span>From</span><input name="date_from" type="date" value="__mg_from__" required></label><label class="field"><span>To</span><input name="date_to" type="date" value="__mg_to__" required></label>
      <!--mg:site-->
      <!--mg:species-->
      <!--mg:condition-->
      <div class="actions"><button>Apply</button><a class="button outline" href="#analytics">Reset</a></div><p class="error" role="alert"></p>
    </form></details>
    <div class="stats analytics-overview"><article class="stat verified-total"><strong><!--mg:verified--></strong><span>Total Verified Reports</span></article><article class="stat"><strong><!--mg:total--></strong><span>Sites</span></article><a class="stat" href="#priority-areas" data-section="priority-areas"><strong><!--mg:attention--></strong><span>Sites needing attention</span></a></div>
    <div class="row analytics-charts"><section class="card"><h2>Site condition</h2><p class="muted chart-unit">Latest verified visit</p><!--mg:health--><ul class="analytics-legend"><!--mg:counts--></ul></section>
    <section class="card"><h2>Monthly observations</h2><p class="muted chart-unit">Verified reports</p><!--mg:visits--></section></div>
    <details class="card analytics-data"><summary>Chart data</summary><div class="table-wrap"><table><thead><tr><th>Month</th><th>Healthy</th><th>Stressed</th><th>At Risk</th><th>Unknown</th><th>Visits</th></tr></thead><tbody><!--mg:months--></tbody></table></div><p><a href="#reports?__mg_query__">View reports</a></p></details>
    <section class="card analytics-followups"><h2>Follow-ups</h2><div class="monitoring-progress"><p><strong><!--mg:verifiedFollowups--></strong> verified</p><p><strong><!--mg:awaiting--></strong> awaiting a visit</p></div><p class="muted">Improved: <!--mg:improved--> · Unchanged: <!--mg:unchanged--> · Declined: <!--mg:declined--></p></section>
    <section class="card analytics-map"><h2>Site map</h2><!--mg:map--><div class="legend"><!--mg:legend--></div></section>
    <section class="card" id="priority-areas" tabindex="-1"><h2>Needs Attention</h2><!--mg:priorities--></section></template>
<?php endif; ?>
