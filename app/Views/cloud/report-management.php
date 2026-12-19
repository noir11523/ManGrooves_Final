<?php declare(strict_types=1); ?>

<?php if ($for('reports', 'verification')): ?>
<template data-mg-view="reports"><!--mg:title-->
    <!--mg:scope-->
    <!--mg:tabs--><form id="filters" class="filters list-filters report-filters" role="search">
    <label class="field"><span>Search</span><input name="q" type="search" value="__mg_search__" maxlength="200" placeholder="Report number, site or species"></label>
    <!--mg:status-->
    <!--mg:condition-->
    <label class="field"><span>From</span><input name="date_from" type="date" value="__mg_from__"></label><label class="field"><span>To</span><input name="date_to" type="date" value="__mg_to__"></label>
    <div class="actions"><button type="submit">Apply filters</button><a class="button outline" href="#reports">Reset</a></div><div class="error" role="alert"></div></form>
    <p class="result-count" role="status"><!--mg:total--> reports</p>
    <!--mg:reports--><!--mg:pager--></template>
<template data-mg-view="report-table"><section class="report-table-card"><div class="table-wrap"><table class="report-table"><caption class="sr-only"><!--mg:caption--></caption><thead><tr><!--mg:headers--></tr></thead><tbody><!--mg:rows--></tbody></table></div></section></template>
<?php endif; ?>

<?php if ($for('report-map')): ?>
<template data-mg-view="map-page"><div class="page-head"><div><h1>Report map</h1></div><button class="outline" id="back">← Back</button></div><div id="report-map-content"></div></template>
<template data-mg-view="report-map"><section class="report-map-page">
    <div class="card map-search-card">
      <form id="map-filters" class="map-report-filters"><div class="row"><label class="field"><span>Find submitted reports</span><input name="q" type="search" value="__mg_search__" maxlength="200" placeholder="Site, barangay, species or report number"></label><!--mg:status--><!--mg:condition--></div><div class="actions"><button type="submit">Apply filters</button><button type="button" class="outline" id="reset-map-filters">Reset filters</button></div></form>
    </div>
    <div id="map-report-error" class="notice" role="alert" hidden><span></span> <button type="button" class="outline">Try again</button></div>
    <div class="map-toolbar"><p id="map-count" class="muted" role="status">Loading reports...</p></div>
    <div id="report-map" class="map large report-map-canvas" aria-label="Report locations"></div>
    <div id="map-tile-error" class="notice" role="status" hidden>Some map tiles could not load. <button type="button" class="outline">Reload map</button></div>
    <div class="legend"><span style="--c:#3f7f43">Healthy</span><span style="--c:#cf961d">Stressed</span><span style="--c:#c6513c">At Risk</span><span style="--c:#788778">Unknown</span></div>
    <p class="muted">Hover over a pin for a summary. Tap or click for details. Colors show condition; pending and rejected reports show the system suggestion.</p>
    <p id="map-empty" class="muted"></p>
    <details class="map-results"><summary id="map-results-label">Report list</summary><div id="map-report-list" class="list"></div><button type="button" class="outline" id="more-map-reports" hidden>Show more reports</button></details>
  </section></template>
<template data-mg-view="mapped-report"><article class="report-row"><div><strong><!--mg:code--></strong><p><!--mg:site--></p><small><!--mg:health--> · <!--mg:date--></small><!--mg:status--></div><div class="actions"><!--mg:locate--><a class="button outline" href="#report/__mg_id__">View report</a></div></article></template>
<?php endif; ?>

<?php if ($for('submit')): ?>
<template data-mg-view="wizard"><div class="page-head"><div><p class="eyebrow">Mangrove report</p><h1>Submit Report</h1></div><a class="button outline" href="#reports">Close</a></div><div class="steps" aria-label="Report steps"><!--mg:steps--></div><section class="card report-task" data-step="__mg_step__"><form id="report-form"><div class="error" role="alert"></div><div id="step-body"></div><div class="actions form-actions"><button type="button" id="previous" class="outline" data-mg-slot-visibility><!--mg:back--></button><button id="next" type="submit"><!--mg:next--></button></div></form></section></template>
<template data-mg-view="details"><h2>What did you observe?</h2><div class="field report-photo-picker"><span>Site overview</span><small>Show the whole mangrove and its surroundings.</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" hidden><input type="file" id="camera-photo" accept="image/*" capture="environment" hidden><div class="actions"><button type="button" class="outline" id="take-photo">Camera</button><button type="button" class="outline" id="choose-photo">Gallery</button></div><small>JPG, PNG or WebP · 800 px minimum on the shorter side · 5 MB each, 12 MB total after resizing. Camera photos over 6 MP can be resized from up to 10 MB.</small></div><img id="photo-preview" class="preview-photo" alt="Your selected photo" data-mg-slot-preview>
      <div class="row"><!--mg:site--><label class="field"><span>Location name</span><input name="sitio_name" type="text" value="__mg_location__" required maxlength="120" placeholder="Sitio or nearby landmark"></label></div><!--mg:note-->
      <input type="checkbox" id="followup" name="followup" hidden data-mg-slot-checked><div id="followup-options" data-mg-slot-visibility></div>
      <div class="row count-row"><label class="field"><span>Living mangroves counted</span><input name="observed_alive_count" type="number" value="__mg_count__" required min="0" max="1000000" step="1"></label></div>
      <label class="field"><span>Notes (optional)</span><textarea name="guardian_remarks" maxlength="5000">__mg_remarks__</textarea></label></template>
<template data-mg-view="place-search"><span>Search a barangay or landmark</span><input id="place-search" name="place_query" type="search" autocomplete="off" maxlength="150" placeholder="Enter a barangay, street, or landmark" value="__mg_query__"><small>Choose a result, then check the pin in Location.</small></template>
<template data-mg-view="closeup"><div class="field report-photo-picker"><span>Close-up</span><small>Show leaves, roots, or any visible damage up close.</small><input type="file" name="closeup_photo" accept="image/jpeg,image/png,image/webp" hidden><div class="actions"><button type="button" class="outline" id="closeup-camera">Camera</button><button type="button" class="outline" id="closeup-gallery">Gallery</button></div><img id="closeup-preview" class="preview-photo" alt="Your close-up photo" hidden></div></template>
<template data-mg-view="extra-photos"><div class="extra-photo-picker" aria-label="Extra photos (optional)"><div id="extra-previews"></div><button type="button" class="outline add-photo" id="add-photos" aria-label="Add another photo"><span aria-hidden="true">＋</span> Photo</button><small id="extra-count"></small><input id="extra-photos" name="extra_photos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></div></template>
<template data-mg-view="count-choice"><div class="count-choice"><label class="count-toggle"><input id="count-unknown" type="checkbox" aria-describedby="count-hint" data-mg-slot-checked><span>Unable to count</span></label><p id="count-hint" role="status" hidden></p></div></template>
<template data-mg-view="location"><div class="report-location"><div class="location-tools"><h2>Where is the mangrove?</h2><label class="field"><span>Search a barangay or landmark</span><input id="place-search" name="place_query" type="search" autocomplete="off" placeholder="Barangay, street, or landmark"><small>Choose a result or move the pin.</small></label><div id="place-results" class="list" role="status"></div><div class="actions location-actions"><button type="button" id="gps" aria-describedby="location-status">Use my location</button><button type="button" id="manual-pin" class="outline">Adjust pin</button></div><p id="location-status" class="muted" role="status">Check the pin.</p><div class="address-status" aria-live="polite"><span id="nearby-address"></span></div><p id="report-barangay" role="status"></p></div><div id="location-map" class="map"></div></div><input type="hidden" name="latitude" value="__mg_latitude__"><input type="hidden" name="longitude" value="__mg_longitude__"></template>
<template data-mg-view="condition-choice"><label class="choice"><input type="__mg_type__" name="obs___mg_group__" value="__mg_id__" data-code="__mg_code__" data-mg-slot-checked><!--mg:image--><span><!--mg:label--></span></label></template>
<template data-mg-view="condition"><fieldset class="choice-group"><legend><!--mg:name--></legend><p><!--mg:question--></p><div class="choice-grid"><!--mg:choices--></div></fieldset></template>
<template data-mg-view="conditions"><h2>What can you see?</h2><p>Choose what you see. Tap a photo to enlarge it.</p><!--mg:questions--></template>
<template data-mg-view="trait-choice"><label class="choice"><input type="radio" name="__mg_key__" value="__mg_value__" data-mg-slot-checked><!--mg:image--><span><!--mg:label--></span></label></template>
<template data-mg-view="trait"><fieldset class="choice-group"><legend><!--mg:name--></legend><p><!--mg:question--></p><div class="choice-grid"><!--mg:choices--></div></fieldset></template>
<template data-mg-view="traits"><h2>Identify the mangrove</h2><p>Choose the closest visible feature. Photos show examples; compare them with what you see at the site.</p><!--mg:questions--></template>
<template data-mg-view="review"><h2>Review your report</h2><p>Check everything below. You can still make changes.</p><section class="summary-card report-review"><h3>Details <button type="button" class="link edit" data-step="0">Edit</button></h3><div class="review-photos"><figure><img id="summary-photo" class="inline-photo" alt="Site overview"><figcaption>Site overview</figcaption></figure><figure><img id="summary-closeup" class="inline-photo" alt="Close-up"><figcaption>Close-up</figcaption></figure></div><dl class="summary"><dt>Location name</dt><dd><!--mg:location--></dd><dt>Living mangroves</dt><dd><!--mg:count--></dd><dt>Species name</dt><dd><!--mg:species--></dd><dt>Notes</dt><dd><!--mg:notes--></dd><!--mg:followup--></dl></section><section class="summary-card"><h3>Location <button type="button" class="link edit" data-step="1">Edit</button></h3><p><!--mg:lat-->, <!--mg:lng--> · <!--mg:source--></p></section><section class="summary-card"><h3>Observations <button type="button" class="link edit" data-step="2">Edit</button></h3><!--mg:condition--><p><!--mg:score--></p><!--mg:answers--></section><label class="check"><input type="checkbox" id="field-confirm" required><span>This photo, location, and observations describe my field visit.</span></label></template>
<?php endif; ?>

<?php if ($for('explore')): ?>
<template data-mg-view="explore"><section class="explore-page"><header class="page-head"><div><h1>Explore mangrove sites</h1><p class="muted">Find sites by species, barangay or condition.</p></div><a class="button outline" id="explore-back" href="__mg_back__">← Back</a></header>
    <form id="explore-filters" class="card"><div class="row"><label class="field"><span>Search sites or species</span><input name="q" type="search" value="__mg_search__" placeholder="Site, barangay or mangrove name" maxlength="200"></label><!--mg:species--><!--mg:location--><!--mg:condition--></div><div class="actions"><button type="submit">Apply filters</button><button type="button" class="outline" id="explore-reset">Reset filters</button></div></form>
    <div class="map-toolbar"><p id="explore-count" role="status"></p></div><div id="explore-map" class="map large report-map-canvas" aria-label="Shared mangrove sites"></div><div class="legend"><!--mg:legend--></div><p class="muted">Hover for a summary, or tap a pin for site details. Timelines follow your account’s access.</p><div id="explore-sites" class="explore-results"></div>
    </section></template>
<template data-mg-view="matching-sites"><h2>Matching sites</h2><div class="list"><!--mg:results--></div></template>
<?php endif; ?>
