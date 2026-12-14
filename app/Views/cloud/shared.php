<?php declare(strict_types=1); ?>

<?php if ($for('users', 'species', 'badge-settings')): ?>
<template data-mg-view="admin-table"><section class="report-table-card"><div class="table-wrap"><table class="report-table admin-table"><thead><tr><!--mg:headers--></tr></thead><tbody><!--mg:rows--></tbody></table></div></section></template>
<template data-mg-view="admin-editor"><form class="admin-editor-form"><div class="page-head"><h2><!--mg:title--></h2><button type="button" class="outline close-editor" aria-label="Close editor">Close</button></div><div class="error" role="alert"></div><!--mg:fields--><div class="actions"><!--mg:remove--><button type="submit">Save</button><button type="button" class="outline close-editor">Cancel</button></div></form></template>
<template data-mg-view="admin-list"><!--mg:heading--><!--mg:counts--><!--mg:filters--><div class="admin-toolbar"><button id="add"><!--mg:button--></button></div><!--mg:table--><p class="empty filter-empty" hidden>No <!--mg:noun--> match. Try another search or reset the filters.</p><!--mg:pager--><dialog id="admin-editor" class="admin-editor" aria-label="Edit __mg_label__"></dialog></template>
<template data-mg-view="catalog-editor"><div class="row"><!--mg:fields--><!--mg:status--></div></template>
<?php endif; ?>

<?php if ($for('users', 'species', 'badge-settings', 'audit', 'history', 'reports', 'verification', 'clusters', 'growth', 'checklist', 'expert-applications')): ?>
<template data-mg-view="list-filters"><form class="filters list-filters" role="search"><!--mg:search--><!--mg:filters--><button type="submit">Apply</button><button type="button" class="outline clear-filters" data-mg-slot-clear>Clear</button></form><p class="muted result-count" role="status" aria-live="polite"></p></template>
<?php endif; ?>
