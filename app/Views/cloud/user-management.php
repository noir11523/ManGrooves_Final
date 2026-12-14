<?php
declare(strict_types=1);

// Names, labels and prefixes below are fixed by the forms, never request data.
$passwordField = static function (string $prefix, string $name, string $label, bool $current = false, bool $help = false): void {
    $id = $prefix . '-' . $name;
    $attributes = $current ? 'autocomplete="current-password"' : 'minlength="8" maxlength="25" autocomplete="new-password"';
    if ($help) $attributes .= ' aria-describedby="register-password-help"';
    ?><div class="field registration-password"><label for="<?= $id ?>"><?= $label ?></label><div class="password-control"><input id="<?= $id ?>" name="<?= $name ?>" type="password" required <?= $attributes ?>><button type="button" class="password-toggle" aria-controls="<?= $id ?>" aria-label="Show <?= strtolower($label) ?>" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="password-eye-slash" d="m3 3 18 18"/></svg></button></div><?php if ($help): ?><div class="password-length" role="progressbar" aria-label="Password length" aria-valuemin="0" aria-valuemax="8" aria-valuenow="0"><span></span></div><small id="register-password-help" aria-live="polite">Use 8 to 25 characters. No special symbols required.</small><?php endif; ?></div><?php
};
?>

<?php if ($for('users')): ?>
<template data-mg-view="user-counts"><p class="user-counts"><span><strong><!--mg:experts--></strong> active experts</span><span><strong><!--mg:guardians--></strong> active coastal guardians</span></p></template>
<template data-mg-view="access-form"><form class="user-form admin-access" data-id="__mg_id__" aria-label="Access for __mg_name__"><div class="error" role="alert"></div><!--mg:role--><!--mg:status--><button>Save</button></form></template>
<template data-mg-view="staff"><p class="muted">Create approved staff access. Share the sign-in details securely.</p><div class="row"><label class="field"><span>First name</span><input name="first_name" type="text" value="" required maxlength="80" autocomplete="given-name"></label><label class="field"><span>Last name</span><input name="last_name" type="text" value="" required maxlength="80" autocomplete="family-name"></label><label class="field"><span>Email</span><input name="email" type="email" value="" required maxlength="190" autocomplete="email"></label><label class="field"><span>Mobile number</span><input name="phone" type="tel" value="" required maxlength="30" autocomplete="tel"></label><!--mg:role--><!--mg:address--><label class="field"><span>Initial password</span><input name="password" type="password" value="" required minlength="8" maxlength="25" autocomplete="new-password"></label><label class="field"><span>Confirm password</span><input name="password_confirmation" type="password" value="" required minlength="8" maxlength="25" autocomplete="new-password"></label></div><div id="staff-credential"><label class="field"><span>Work or professional ID photo</span><input type="file" name="id_photo" accept="image/jpeg,image/png,image/webp" required><small>Private · JPG, PNG or WebP up to 5 MB. Verify the credentials before granting access.</small></label></div></template>
<?php endif; ?>

<?php if ($for('login')): ?>
<template data-mg-view="sign-in"><a class="auth-back" href="#home"><span aria-hidden="true">←</span> Back to home</a>
    <header class="signin-heading"><span class="signin-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4C10 2 3 6 5 14c2 7 14 7 15-10Z"/><path d="M4 21 15 10M9 16l-1-5M12 13h5"/></svg></span><h1>Sign in</h1><p>Welcome back to ManGROOVES.</p></header>
    <form id="login"><div class="error" role="alert"></div><label class="field"><span>Email</span><input name="email" type="email" value="" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="you@example.com"></label><?php $passwordField('login', 'password', 'Password', true); ?>

    <div class="signin-help"><a href="#forgot-password">Forgot password?</a></div>
    <button type="submit" class="signin-submit">Sign in</button></form>
    <div class="signin-join"><p>New to ManGROOVES?</p><a class="button outline" href="#register">Create account</a></div></template>
<?php endif; ?>

<?php if ($for('register')): ?>
<template data-mg-view="registration"><a class="auth-back" href="#login">&larr; Back to sign in</a>
    <ol class="account-steps" aria-label="Registration progress"><li>1. Account</li><li>2. Verify email</li><li>3. Profile</li></ol>
    <header class="registration-heading"><h1 id="registration-title" tabindex="-1">Create account</h1><p id="registration-description">Start with your name, email, and password.</p></header>
    <form id="registration"><div class="error" role="alert"></div>
      <fieldset data-step="0">
        <div class="row"><label class="field"><span>First name</span><input name="first_name" type="text" value="" required maxlength="80" autocomplete="given-name"></label><label class="field"><span>Last name</span><input name="last_name" type="text" value="" required maxlength="80" autocomplete="family-name"></label></div>
        <label class="field"><span>Email</span><input name="email" type="email" value="" required autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com"></label>
        <div class="registration-passwords"><?php $passwordField('register', 'password', 'Password', false, true); $passwordField('register', 'password_confirmation', 'Confirm password'); ?></div>
        <label class="registration-consent"><input type="checkbox" name="privacy_consent" value="1" required><span>I have read the <a href="#privacy" target="_blank" rel="noopener">privacy notice</a> and agree to the use of my account details, location, and field observations.</span></label>
      </fieldset>
      <fieldset data-step="1" hidden disabled>
        <p id="email-code-status" role="status"></p>
        <label class="field"><span>Verification code</span><input name="code" class="otp-input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required aria-describedby="code-help" placeholder="000000"></label>
        <p class="muted" id="code-help">Check Inbox or Spam. The code expires in 10 minutes.</p>
      </fieldset>
      <fieldset data-step="2" hidden disabled>
        <p class="verified-email" id="verified-email"></p>
        <!--mg:role-->
        <div id="expert-proof" hidden><p class="notice">Experts need admin approval. Your ID photo is private and visible only to administrators.</p><label class="field"><span>Work or professional ID photo</span><input type="file" name="id_photo" accept="image/jpeg,image/png,image/webp" aria-describedby="expert-id-help"><small id="expert-id-help">Upload one clear JPG, PNG or WebP photo, up to 5 MB. Make sure your name and credentials are readable.</small></label><img id="id-photo-preview" class="preview-photo" alt="Your selected ID photo" hidden></div>
        <!--mg:address--><!--mg:contact-->
      </fieldset>
      <button type="submit" class="registration-submit" id="registration-submit">Continue</button>
      <div class="registration-secondary"><button type="button" class="outline" id="resend-code" hidden>Resend code</button><button type="button" class="outline" id="registration-back" hidden>Change email</button></div>
      <p class="registration-next muted" id="registration-next">We will send a verification code to your email.</p>
      <p class="registration-signin">Already have an account? <a href="#login">Sign in</a></p>
    </form></template>
<template data-mg-view="application-sent"><h1 tabindex="-1">Application submitted</h1><p>Your expert application is under review.</p><p>We'll email the decision and any admin note to <strong style="overflow-wrap:anywhere"><!--mg:email--></strong>.</p><p>Check your <strong>Inbox and Spam folder</strong> for updates.</p><p>You can also sign in to check your application status.</p><a class="button registration-submit" href="#login">Back to sign in</a></template>
<template data-mg-view="account-created"><h1>Account created</h1><p role="status">Opening your dashboard...</p><div class="error" role="alert"></div><button type="button" class="registration-submit" id="open-dashboard" hidden>Continue to dashboard</button></template>
<?php endif; ?>

<?php if ($for('forgot-password')): ?>
<template data-mg-view="recovery"><h1>Forgot password?</h1><p>We will email you a reset code.</p><form id="recovery"><div class="error" role="alert"></div><label class="field"><span>Email</span><input name="email" type="email" value="" required autocomplete="email"></label><div id="reset-fields" hidden><label class="field"><span>Email code</span><input name="code" type="text" value="" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8"></label><?php $passwordField('reset', 'password', 'New password'); $passwordField('reset', 'password_confirmation', 'Confirm password'); ?></div><p id="recovery-status" role="status"></p><div class="actions"><button type="submit" id="recovery-submit">Send reset code</button><button type="button" id="reset-resend" class="outline" hidden>Resend code</button><a href="#login">Back to sign in</a></div></form></template>
<?php endif; ?>

<?php if ($for('profile')): ?>
<template data-mg-view="profile"><div class="page-head"><div><h1>Profile settings</h1></div><button class="outline" id="back">← Back</button></div><div class="row profile-layout"><section class="card"><h2>Your details</h2><form id="profile"><div class="error" role="alert"></div><label class="field"><span>First name</span><input name="first_name" type="text" value="__mg_first__" required maxlength="80"></label><label class="field"><span>Last name</span><input name="last_name" type="text" value="__mg_last__" required maxlength="80"></label><label class="field"><span>Email</span><input name="email" type="email" value="__mg_email__" readonly></label><small>Your email stays the same.</small><!--mg:address--><!--mg:contact--><button type="submit">Save profile</button></form></section><section class="card"><h2>Change password</h2><p class="muted">Use 8–25 characters.</p><form id="password"><div class="error" role="alert"></div><?php $passwordField('security', 'current', 'Current password', true); $passwordField('security', 'next', 'New password'); $passwordField('security', 'confirmation', 'Confirm new password'); ?><button type="submit">Change password</button></form></section></div></template>
<?php endif; ?>

<?php if ($for('register', 'login', 'forgot-password')): ?>
<template data-mg-view="auth"><section class="auth card"><!--mg:content--></section></template>
<?php endif; ?>

<?php if ($for('expert-applications')): ?>
<template data-mg-view="application-review"><!--mg:submitted--><form class="application"><div class="error" role="alert"></div><label class="field"><span>Message to applicant</span><textarea name="note" maxlength="1000" rows="3" placeholder="Add a short note about your decision"></textarea><small>Required to decline. Included in the decision email.</small></label><div class="actions"><button name="action" value="approve">Approve expert</button><button class="outline" name="action" value="reject">Decline</button></div></form></template>
<template data-mg-view="application-result"><!--mg:note--><!--mg:reviewer--><div class="application-mail" data-state="__mg_state__"><small role="status" title="__mg_title__"><!--mg:status--></small><!--mg:retry--></div></template>
<template data-mg-view="application"><article class="card application-card" data-uid="__mg_uid__"><header class="application-heading"><h2><!--mg:name--></h2><span class="pill __mg_state__"><!--mg:status--></span></header><p class="application-email"><!--mg:email--></p><!--mg:credentials--><!--mg:photo--><!--mg:decision--></article></template>
<template data-mg-view="applications"><section class="expert-applications-page"><div class="page-head"><div><h1><!--mg:heading--></h1><p class="muted">Review credentials and send your decision to the applicant.</p></div><a class="button outline" href="#users">Back to users</a></div><div class="list application-list"><!--mg:applications--></div><p class="empty filter-empty" hidden>No applications match your search.</p></section></template>
<?php endif; ?>

<?php if ($for('notifications')): ?>
<template data-mg-view="notice"><button class="report-row notification" data-id="__mg_id__"><div><strong><!--mg:unread--><!--mg:title--></strong><p><!--mg:message--></p><small><!--mg:date--></small></div></button></template>
<template data-mg-view="notifications"><!--mg:title--><button id="mark-all" class="outline" data-mg-slot-visibility>Mark all read</button><div class="list" style="margin-top:20px"><!--mg:notices--></div><!--mg:pager--></template>
<?php endif; ?>
