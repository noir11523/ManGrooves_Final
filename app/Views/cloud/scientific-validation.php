<?php declare(strict_types=1); ?>

<?php if ($for('report')): ?>
<template data-mg-view="answer"><li><span><!--mg:label--></span><!--mg:score--></li></template>
<template data-mg-view="observation"><article class="checklist-answer"><h3><!--mg:name--></h3><ul><!--mg:answers--></ul></article></template>
<?php if ($staffViews): ?>
<template data-mg-view="decision"><p><strong><!--mg:action--> · <!--mg:reviewer--></strong><br><!--mg:before--> → <!--mg:after--><br><small><!--mg:date--></small><!--mg:note--></p></template>
<template data-mg-view="activity"><section class="card" style="margin-top:20px"><h2>Review activity</h2><!--mg:reviews--></section></template>
<?php endif; ?>
<template data-mg-view="report"><!--mg:heading--><div class="actions"><!--mg:status--><!--mg:condition--><!--mg:legacy--></div><div class="row report-overview">
    <section class="card report-evidence">
        <div class="report-evidence-heading"><h2>Evidence photos</h2><small class="muted">Select a photo to enlarge.</small></div>
        <div class="report-evidence-grid">
            <figure><img id="report-photo" class="preview-photo" alt="Site overview"><figcaption>Site overview</figcaption></figure>
            <!--mg:closeup-->
        </div>
        <!--mg:remarks-->
    </section>
    <section class="card"><dl class="summary"><!--mg:summary--><dt>Species name</dt><dd><!--mg:species--></dd></dl><!--mg:timeline--></section>
</div>
    <section class="card report-checklist" style="margin-top:20px"><h2>Observations</h2><!--mg:score--><div class="answer-grid"><!--mg:observations--></div></section>
    <!--mg:feedback-->
    <!--mg:controls-->
    <!--mg:history--></template>
<template data-mg-view="followup"><section class="card follow-up-card"><h2><!--mg:state--></h2><p><!--mg:instruction--></p><!--mg:link--></section></template>
<template data-mg-view="observation-history"><section class="card"><h2>Observation history</h2><div class="list"><!--mg:visits--></div></section></template>
<?php if ($staffViews): ?>
<template data-mg-view="request"><label class="check"><input type="checkbox" name="needs_follow_up" value="1" data-mg-slot-checked><span>Request follow-up</span></label></template>
<template data-mg-view="feedback"><label class="field"><span>Feedback</span><textarea name="expert_feedback" maxlength="5000" placeholder="Add your findings and any instructions for the next visit.">__mg_note__</textarea><!--mg:required--></label></template>
<template data-mg-view="update-review"><h2>Feedback and follow-up</h2><form id="review"><div class="error" role="alert"></div><!--mg:followup--><!--mg:feedback--><button>Save changes</button></form></template>
<template data-mg-view="validation"><h2>Review this report</h2><p>Check the photo and answers, then choose your decision.</p><form id="review"><div class="error" role="alert"></div><!--mg:action--><div id="corrections" class="row"><!--mg:health--><!--mg:species--><!--mg:rarity--></div><!--mg:followup--><!--mg:feedback--><button type="submit">Save review</button></form></template>
<?php endif; ?>
<template data-mg-view="condition-total"><div class="condition-total"><div><strong>Total condition score</strong><span class="condition-total-value"><!--mg:score--></span></div><p>Suggested condition: <strong><!--mg:suggested--></strong></p><!--mg:final--><p>Leaf color + pests + roots · up to 2 points each</p><small>6 Healthy · 3–5 Stressed · 0–2 At Risk</small><!--mg:note--></div></template>
<?php endif; ?>

<?php if ($staffViews && $for('reports', 'verification', 'history')): ?>
<template data-mg-view="report-tabs"><nav class="actions" aria-label="Reports and monitoring views" style="margin-bottom:20px"><a class="button __mg_reports__" href="#reports" data-mg-slot-list>Reports</a><a class="button __mg_reviews__" href="#reports?view=reviews" data-mg-slot-history>Review activity</a></nav></template>
<template data-mg-view="review-row"><a class="report-row" href="#report/__mg_id__"><div><strong><!--mg:code--> · <!--mg:action--></strong><p><!--mg:reviewer--> · <!--mg:date--></p><small><!--mg:before--> → <!--mg:after--></small></div><!--mg:status--></a></template>
<template data-mg-view="history"><div class="page-head"><div><h1>All reports</h1><p class="muted">Reports and their review decisions.</p></div><button class="outline" id="back">← Back</button></div><!--mg:tabs--><div class="list"><!--mg:reviews--></div><!--mg:pager--></template>
<?php endif; ?>

<?php if ($for('checklist')): ?>
<template data-mg-view="checklist"><section class="checklist-page"><div class="page-head"><div><h1>Condition checklist</h1><p class="muted">Edit questions, photos, and choices. Existing reports keep their original answers.</p></div><a class="button outline" href="#dashboard">← Dashboard</a></div><p class="notice">Condition uses leaf color, pests, and roots: 6 Healthy · 3–5 Stressed · 0–2 At Risk. All of the above uses the lowest condition score. Not Sure in these three checks leaves the total incomplete. Supporting observations provide additional information for Expert review and do not affect mangrove condition scoring.</p><div id="criteria"></div></section></template>
<template data-mg-view="option-fields"><!--mg:photo--><label class="field"><span>Choice</span><input name="label" type="text" value="__mg_label__" required maxlength="190"></label><!--mg:points--><label class="field"><span>Choice photo</span><input type="file" data-image="option_image___mg_id__" accept="image/jpeg,image/png,image/webp"><small><!--mg:filename--></small></label><!--mg:remove--><button type="button" class="link remove">Remove choice</button></template>
<template data-mg-view="option"><div class="option-editor __mg_state__" data-option="__mg_id__"><!--mg:editor--></div></template>
<template data-mg-view="restore-choices"><details class="special-choices"><summary>Restore a special choice</summary><div class="actions"><!--mg:buttons--></div></details></template>
<template data-mg-view="criterion"><summary><strong><!--mg:name--></strong><span class="muted"><!--mg:scoring--></span></summary><form><div class="error" role="alert"></div><div class="row"><label class="field"><span>Category name</span><input name="name" type="text" value="__mg_category__" required maxlength="120"></label><label class="field"><span>Question</span><input name="question_text" type="text" value="__mg_question__" required maxlength="255"></label></div><div class="actions"><button type="submit">Save changes</button></div>
        <div class="choice-grid" style="margin-top:18px"><!--mg:choices--></div>
        <div class="actions"><button type="button" class="outline add" data-kind="standard">Add choice</button><button type="submit">Save changes</button></div>
        <!--mg:restore--></form></template>
<template data-mg-view="checklist-tools"><button type="button" aria-expanded="false" aria-controls="create-category">+ Add category</button><button type="button" class="outline" aria-expanded="false" aria-controls="order-categories">Reorder</button></template>
<template data-mg-view="order"><h2>Question order</h2><div class="order-list"></div><div class="actions"><button type="button">Save order</button></div></template>
<template data-mg-view="order-item"><div class="order-row"><span><!--mg:name--></span><button type="button" data-move="__mg_up__" data-step="-1" data-mg-slot-first aria-label="Move up">&#8593;</button><button type="button" data-move="__mg_down__" data-step="1" data-mg-slot-last aria-label="Move down">&#8595;</button></div></template>
<template data-mg-view="edit-trait"><div class="row"><label class="field"><span>Category name</span><input name="name" type="text" value="__mg_name__" required maxlength="120"></label><label class="field"><span>Question</span><input name="question_text" type="text" value="__mg_question__" required maxlength="255"></label></div><button>Save changes</button><p role="status"></p></template>
<template data-mg-view="add-trait"><label class="field"><span>New choice</span><input required maxlength="190"></label><button>Add choice</button></template>
<template data-mg-view="category"><h2>Add category</h2><form><fieldset class="category-types"><legend>Type</legend><label><input type="radio" name="category_type" value="trait" checked>Traits</label><label><input type="radio" name="category_type" value="condition">Site Conditions</label></fieldset><label class="field"><span>Category name</span><input name="name" type="text" value="" required maxlength="120"></label><label class="field"><span>Question</span><input name="question_text" type="text" value="" required maxlength="255"></label><label class="field"><span>Answers</span><select name="selection_mode"><option value="single">Choose one</option><option value="multiple">Choose several</option></select></label><div class="category-choices"></div><button type="button" class="outline add-category-choice">+ Add choice</button><p><small class="category-help"></small></p><div class="actions"><button type="submit">Save category</button><button type="button" class="outline cancel-category">Cancel</button></div><p role="status"></p></form></template>
<template data-mg-view="new-choice"><label class="field"><span>Choice</span><input class="choice-label" required maxlength="190"></label><label class="field choice-points"><span>Points</span><input type="number" value="0" min="-2" max="2" step="1" required></label><button type="button" class="outline" aria-label="Remove choice">&times;</button><label class="field choice-photo"><span>Photo (optional)</span><input type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, or WebP &middot; Up to 5 MB</small><img class="choice-photo-preview" alt="Choice photo" hidden><button type="button" class="outline clear-choice-photo" hidden>Remove photo</button></label></template>
<?php endif; ?>
