<?php declare(strict_types=1); ?>

<?php if ($for('audit')): ?>
<template data-mg-view="event"><tr><td><!--mg:date--></td><td><!--mg:actor--></td><td><!--mg:action--></td><td><!--mg:entity--> #<!--mg:id--></td></tr></template>
<template data-mg-view="audit"><div class="page-head"><div><h1>Audit log</h1><p class="muted">Account, checklist, and report changes.</p></div><a class="button outline" href="#dashboard">← Dashboard</a></div><div class="card table-wrap"><table><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th></tr></thead><tbody><!--mg:rows--></tbody></table></div><!--mg:pager--></template>
<?php endif; ?>
