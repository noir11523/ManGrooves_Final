import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart' show sha256;
import 'package:http/http.dart' as http;

import 'api_client.dart';
import 'supabase_session.dart';

/// Shared cloud API on Supabase Edge Functions; no LAN discovery or editable server IP.
class SupabaseApiClient extends ApiClient {
  SupabaseApiClient({
    String projectUrl = const String.fromEnvironment('SUPABASE_URL'),
    this.publishableKey = const String.fromEnvironment(
      'SUPABASE_PUBLISHABLE_KEY',
    ),
    http.Client? client,
    SupabaseSessionStorage? storage,
  }) : projectUrl = projectUrl.replaceFirst(RegExp(r'/+$'), ''),
       _client = client ?? http.Client(),
       super(baseUrl: 'https://supabase-setup-required.invalid/mobile-api') {
    _session = SupabaseSession(
      projectUrl: this.projectUrl,
      publishableKey: publishableKey,
      client: _client,
      storage: storage,
    );
  }

  final String projectUrl, publishableKey;
  bool get hasPublicKey => _isPublicKey(publishableKey);
  Future<String> liveToken() => _session.token();
  final http.Client _client;
  late final SupabaseSession _session;
  Map<String, dynamic>? _config;
  Map<String, dynamic>? _checklistVersions;
  @override
  String get baseUrl =>
      '${projectUrl.replaceFirst(RegExp(r'/+$'), '')}/functions/v1/api';
  @override
  bool get supportsLocalServerSelection => false;
  @override
  bool get supportsCloudAccounts => true;
  @override
  Future<Map<String, dynamic>> cloudRequest(
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
    bool anonymous = false,
  }) => _request(path, body: body, query: query, authenticated: !anonymous);
  @override
  Future<Map<String, dynamic>> cloudUpload(
    String path,
    Map<String, dynamic> input,
    Map<String, String> files, {
    String? token,
  }) async {
    final request = http.MultipartRequest('POST', resolve(path));
    request.fields['payload'] = jsonEncode(input);
    for (final entry in files.entries) {
      request.files.add(
        await http.MultipartFile.fromPath(entry.key, entry.value),
      );
    }
    request.headers['Authorization'] =
        'Bearer ${token ?? await _session.token()}';
    return _decode(
      await http.Response.fromStream(
        await _client.send(request).timeout(const Duration(seconds: 120)),
      ),
    );
  }

  @override
  Future<Uint8List> cloudFile(String path, {Map<String, String>? query}) async {
    final response = await _client
        .get(
          resolve(path).replace(queryParameters: query),
          headers: {'Authorization': 'Bearer ${await _session.token()}'},
        )
        .timeout(const Duration(seconds: 60));
    if (response.statusCode != 200) _decode(response);
    return response.bodyBytes;
  }

  @override
  bool get hasToken => _session.hasSession;
  @override
  Map<String, String> get imageHeaders => _session.cachedToken == null
      ? const {}
      : {'Authorization': 'Bearer ${_session.cachedToken}'};

  @override
  Future<void> initialize() async {
    if (!RegExp(r'^https://[a-z0-9-]+\.supabase\.co/?$').hasMatch(projectUrl) ||
        !_isPublicKey(publishableKey)) {
      throw const ApiException(
        'Supabase setup is not finished. Build this app with your Supabase project configuration.',
      );
    }
    await _session.initialize();
  }

  @override
  Future<void> connectToLocalServer(String address) async =>
      throw const ApiException(
        'This app connects to Supabase over the internet.',
      );
  @override
  Future<Map<String, dynamic>> configuration({bool force = false}) async {
    if (!force && _config != null) return _config!;
    final data = await _request('configuration.php', authenticated: false);
    if (data['backend'] != 'supabase' ||
        data['project_id'] != Uri.parse(projectUrl).host.split('.').first ||
        data['api_id'] != 'org.mangrooves.mobile-api') {
      throw const ApiException('This Supabase deployment is not ready.');
    }
    _config = data;
    return data;
  }

  @override
  Future<Map<String, dynamic>> login(String email, String password) async {
    await configuration();
    await _session.signIn(email, password);
    try {
      return await me();
    } catch (_) {
      await clearSession();
      rethrow;
    }
  }

  @override
  Future<Map<String, dynamic>> register(Map<String, dynamic> form) async {
    await configuration();
    return _request('register.php', body: form, authenticated: false);
  }

  @override
  Future<Map<String, dynamic>> me() => _request('me.php');
  @override
  Future<Map<String, dynamic>> dashboard() => _request('dashboard.php');
  @override
  Future<Map<String, dynamic>> reportForm() async {
    final data = await _request('report-form.php');
    _checklistVersions = {
      for (final c in data['criteria'] as List) '${c['id']}': c['version'],
    };
    return data;
  }

  @override
  Future<Map<String, dynamic>> badges() => _request('badges.php');
  @override
  Future<Map<String, dynamic>> profile() => _request('profile.php');
  @override
  Future<Map<String, dynamic>> updateProfile(Map<String, dynamic> form) =>
      _request('profile.php', body: form);
  @override
  Future<Map<String, dynamic>> checklist() => _request('checklist.php');
  @override
  Future<Map<String, dynamic>> verification({
    int page = 1,
    String query = '',
    String health = '',
    String status = 'pending',
    bool verifiedAttention = false,
    String dateFrom = '',
    String dateTo = '',
  }) => _request(
    'verification.php',
    query: {
      'page': '$page',
      'q': query,
      'health': health,
      'status': status,
      if (verifiedAttention) 'verified_attention': '1',
      'date_from': dateFrom,
      'date_to': dateTo,
    },
  );
  @override
  Future<Map<String, dynamic>> analytics() => _request('analytics.php');
  @override
  Future<Map<String, dynamic>> notifications({int page = 1}) =>
      _request('notifications.php', query: {'page': '$page'});
  @override
  Future<Map<String, dynamic>> notificationSummary() =>
      _request('notifications.php', query: {'summary_only': '1'});
  @override
  Future<Map<String, dynamic>> markNotificationRead(int id) =>
      _request('notifications.php', body: {'action': 'mark_read', 'id': id});
  @override
  Future<Map<String, dynamic>> markAllNotificationsRead() =>
      _request('notifications.php', body: {'action': 'mark_all'});
  @override
  Future<Map<String, dynamic>> previousReports(int clusterId) =>
      _request('previous-reports.php', query: {'cluster_id': '$clusterId'});
  @override
  Future<Map<String, dynamic>> reviewReport(Map<String, dynamic> form) =>
      _request('review.php', body: form);
  @override
  Future<Map<String, dynamic>> reports({int page = 1}) =>
      filteredReports(page: page);
  @override
  Future<Map<String, dynamic>> filteredReports({
    int page = 1,
    String status = '',
    bool needsAttention = false,
    int? clusterId,
    String query = '',
    String health = '',
    String dateFrom = '',
    String dateTo = '',
  }) => _request(
    'reports.php',
    query: {
      'page': '$page',
      'q': query,
      'health': health,
      'date_from': dateFrom,
      'date_to': dateTo,
      'status': status,
      if (needsAttention) 'needs_attention': '1',
      if (clusterId != null) 'cluster_id': '$clusterId',
    },
  );
  @override
  Future<Map<String, dynamic>> report(int id) =>
      _request('report.php', query: {'id': '$id'});
  @override
  Future<Map<String, dynamic>> reportMap({
    int page = 1,
    String status = '',
    String health = '',
    String query = '',
  }) => _request(
    'reports.php',
    query: {'page': '$page', 'status': status, 'health': health, 'q': query},
  );
  @override
  Future<Map<String, dynamic>> clusters({
    String query = '',
    String health = '',
  }) => _request('clusters.php', query: {'q': query, 'health': health});
  @override
  Future<Map<String, dynamic>> cluster(int id) =>
      _request('cluster.php', query: {'id': '$id'});
  @override
  Future<Map<String, dynamic>> validationHistory({
    int page = 1,
    String query = '',
    String action = '',
  }) => _request(
    'validation-history.php',
    query: {'page': '$page', 'q': query, 'action': action},
  );
  @override
  Future<Map<String, dynamic>> reportPreview(Map<String, dynamic> input) async {
    final data = await _request(
      'report-preview.php',
      body: {...input, 'checklist_versions': _checklistVersions},
    );
    _checklistVersions = Map<String, dynamic>.from(
      data['checklist_versions'] as Map,
    );
    return data;
  }

  @override
  Future<Map<String, dynamic>> updateAccountSecurity(
    Map<String, dynamic> form,
  ) async {
    if (form['action'] != 'password') {
      throw const ApiException('Choose a valid account action.');
    }
    if (form['current_password'] == form['new_password']) {
      throw const ApiException('Choose a different new password.');
    }
    final user = (await me())['user'] as Map;
    // Reauthentication issues a fresh auth_time. The API independently checks
    // this before allowing a password change and revokes all previous sessions.
    await _session.signIn('${user['email']}', '${form['current_password']}');
    final result = await _request(
      'account-security.php',
      body: {
        'action': 'password',
        'new_password': form['new_password'],
        'new_password_confirmation': form['new_password_confirmation'],
      },
    );
    await clearSession();
    return result;
  }

  @override
  Future<Map<String, dynamic>> saveChecklist(
    Map<String, dynamic> data,
    Map<String, String> images,
  ) async {
    final request = http.MultipartRequest(
      'POST',
      resolve(
        data['action'] == 'trait_image' ? 'trait-images.php' : 'checklist.php',
      ),
    );
    request.fields['payload'] = jsonEncode(data);
    for (final entry in images.entries) {
      request.files.add(
        await http.MultipartFile.fromPath(entry.key, entry.value),
      );
    }
    return _multipart(request);
  }

  // One draft only. The complete set is always checked again on Continue
  // and on submission, including files recovered after a restart.
  final _fingerprints = <String, String>{};
  String? _photoDraft;

  @override
  Future<void> checkReportPhotos(
    List<String> paths,
    String submissionToken, {
    int? candidateIndex,
  }) async {
    if (_photoDraft != submissionToken) {
      _fingerprints.clear();
      _photoDraft = submissionToken;
    }
    _fingerprints.removeWhere((path, _) => !paths.contains(path));
    final others = paths.asMap().entries.where((e) => e.key != candidateIndex);
    final single = candidateIndex != null &&
        others.every((e) => _fingerprints.containsKey(e.value));
    final selected = single ? [paths[candidateIndex]] : paths;
    final request = http.MultipartRequest(
      'POST',
      resolve('check-report-photos.php'),
    );
    request.fields['payload'] = jsonEncode({
      'submission_token': submissionToken,
      'candidate_index': ?(single ? 0 : candidateIndex),
    });
    for (var i = 0; i < selected.length; i++) {
      request.files.add(
        await http.MultipartFile.fromPath('photo_$i', selected[i]),
      );
    }
    try {
      final data = await _multipart(request);
      final hash = data['candidate_hash'];
      if (candidateIndex != null && hash is String && hash.length == 64) {
        if (others.any((e) => _fingerprints[e.value] == hash)) {
          throw ApiException(
            'Photo already added. Choose another.',
            code: 'photo_duplicate',
            photoIndices: [candidateIndex],
          );
        }
        _fingerprints[paths[candidateIndex]] = hash;
      }
    } on ApiException catch (e) {
      if (!single) rethrow;
      throw ApiException(e.message, code: e.code, statusCode: e.statusCode,
          photoIndices: [candidateIndex]);
    }
  }

  @override
  Future<Map<String, dynamic>> submitReport({
    required Map<String, String> fields,
    required Map<String, List<int>> observations,
    required String photoPath,
    String? closeupPhotoPath,
    List<String> extraPhotoPaths = const [],
  }) async {
    final request = http.MultipartRequest('POST', resolve('submit-report.php'));
    // Use the API's logical order, independent of multipart field order.
    final hashes = <String>[];
    for (final path in [photoPath, ?closeupPhotoPath, ...extraPhotoPaths]) {
      final digest = await sha256.bind(File(path).openRead()).single;
      hashes.add(digest.toString());
    }
    request.fields['payload'] = jsonEncode({
      ...fields,
      'transfer_hashes': hashes,
      'observations': observations,
      'checklist_versions': _checklistVersions,
    });
    request.files.add(await http.MultipartFile.fromPath('photo', photoPath));
    for (var i = 0; i < extraPhotoPaths.length; i++) {
      request.files.add(
        await http.MultipartFile.fromPath('extra_photo_$i', extraPhotoPaths[i]),
      );
    }
    if (closeupPhotoPath != null) {
      request.files.add(
        await http.MultipartFile.fromPath('closeup_photo', closeupPhotoPath),
      );
    }
    return _multipart(request);
  }

  Future<Map<String, dynamic>> _multipart(http.MultipartRequest request) async {
    request.headers['Authorization'] = 'Bearer ${await _session.token()}';
    final response = await http.Response.fromStream(
      await _client.send(request).timeout(const Duration(seconds: 120)),
    );
    return _decode(response);
  }

  @override
  Future<Map<String, dynamic>> filteredAnalytics(Map<String, String> filters) =>
      _request('analytics.php', query: filters);

  @override
  Future<Uint8List> analyticsPdf({
    Map<String, String> filters = const {},
  }) async {
    final response = await _client
        .get(
          resolve('export-analytics.php').replace(queryParameters: filters),
          headers: {'Authorization': 'Bearer ${await _session.token()}'},
        )
        .timeout(const Duration(seconds: 120));
    if (response.statusCode != 200) _decode(response);
    if (!(response.headers['content-type'] ?? '').startsWith(
      'application/pdf',
    )) {
      throw const ApiException('The PDF could not be generated.');
    }
    return response.bodyBytes;
  }

  @override
  Future<void> logout() async {
    try {
      await _request('logout.php', body: {});
    } catch (_) {
      /* Local sign-out still works offline. */
    }
    await clearSession();
  }

  @override
  Future<void> clearSession() => _session.clear();
  @override
  Uri resolve(String relativePath) {
    if (relativePath.contains('../mobile-api/')) {
      return Uri.parse('$baseUrl/')
          .resolve(relativePath.split('../mobile-api/').last);
    }
    if (relativePath.startsWith('../assets/')) {
      final path = relativePath.substring('../assets/'.length);
      return Uri.parse(
        '$projectUrl/storage/v1/object/public/mangrooves-reference/',
      ).resolve(path);
    }
    return Uri.parse('$baseUrl/').resolve(relativePath);
  }

  bool _isPublicKey(String key) {
    if (key.startsWith('sb_publishable_')) return key.length > 20;
    try {
      final value = jsonDecode(
        utf8.decode(base64Url.decode(base64Url.normalize(key.split('.')[1]))),
      ) as Map;
      return value['role'] == 'anon';
    } catch (_) {
      return false;
    }
  }

  Future<Map<String, dynamic>> _request(
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
    bool authenticated = true,
  }) async {
    final uri = resolve(path).replace(queryParameters: query);
    Future<http.Response> send({bool force = false}) async {
      final headers = {
        'Accept': 'application/json',
        if (body != null) 'Content-Type': 'application/json',
        if (authenticated)
          'Authorization': 'Bearer ${await _session.token(force: force)}',
      };
      return (body == null
              ? _client.get(uri, headers: headers)
              : _client.post(uri, headers: headers, body: jsonEncode(body)))
          .timeout(const Duration(seconds: 60));
    }

    var response = await send();
    // Retry only a rejected authentication attempt, never a timed-out mutation.
    if (authenticated && response.statusCode == 401) {
      response = await send(force: true);
    }
    return _decode(response);
  }

  Map<String, dynamic> _decode(http.Response response) {
    if (response.statusCode == 413) {
      throw const ApiException('Upload too large. Use smaller files.', statusCode: 413);
    }
    Map<String, dynamic> data;
    try {
      data = Map<String, dynamic>.from(jsonDecode(response.body) as Map);
    } catch (_) {
      throw const ApiException(
        'Could not reach ManGROOVES. Check your internet connection.',
      );
    }
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        data['ok'] != true) {
      throw ApiException(
        data['message']?.toString() ?? 'Could not complete the request.',
        statusCode: response.statusCode,
        code: data['code']?.toString(),
        photoIndices: (data['photo_indices'] as List? ?? [])
            .whereType<int>()
            .toList(),
      );
    }
    return data;
  }
}
