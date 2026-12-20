import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/widgets.dart';

import 'api_client.dart';
import 'supabase_api_client.dart';

// Only the signed-in shell owns a socket. Screens retain their existing API
// permissions and fetch fresh data rather than applying values from the wire.
class LiveUpdates {
  LiveUpdates._(this.api);
  final SupabaseApiClient api;
  static final _sessions = Expando<LiveUpdates>();
  static LiveUpdates? forApi(ApiClient api) {
    if (!const bool.fromEnvironment('MG_LIVE_UPDATES') ||
        api is! SupabaseApiClient ||
        !api.publishableKey.startsWith('sb_publishable_')) {
      return null;
    }
    return _sessions[api] ??= LiveUpdates._(api);
  }

  final _events = StreamController<Set<String>>.broadcast();
  Stream<Set<String>> get events => _events.stream;
  final _pending = <String>{};
  int _generation = 0, _failures = 0;
  WebSocket? _socket;
  Timer? _heartbeat, _timeout, _retry, _debounce, _renew;

  void _emit(String scope) {
    _pending.add(scope);
    _debounce ??= Timer(const Duration(milliseconds: 350), () {
      _debounce = null;
      _events.add({..._pending});
      _pending.clear();
    });
  }

  void stop() {
    _generation++;
    _timeout?.cancel();
    _heartbeat?.cancel();
    _retry?.cancel();
    _renew?.cancel();
    _debounce?.cancel();
    _debounce = null;
    _pending.clear();
    _socket?.close();
    _socket = null;
  }

  static String? scopeOf(Map frame, String topic) {
    final body = frame['payload'];
    if (frame['topic'] != topic ||
        frame['event'] != 'broadcast' ||
        body is! Map ||
        body['event'] != 'invalidate' ||
        body['payload'] is! Map) {
      return null;
    }
    final scope = body['payload']['scope'];
    return const {
          'reports',
          'clusters',
          'notifications',
          'user_badges',
          'audit_logs',
          'users',
          'expert_applications',
        }.contains(scope)
        ? scope as String
        : null;
  }

  Future<void> start() async {
    stop();
    final generation = _generation;
    void retry() {
      if (generation != _generation) return;
      stop();
      final delay = [15, 30, 60, 120][_failures.clamp(0, 3)];
      if (_failures++ > 0) _emit('resume');
      _retry = Timer(Duration(seconds: delay), start);
    }

    try {
      final token = await api.liveToken();
      if (generation != _generation) return;
      final claims = jsonDecode(
        utf8.decode(base64Url.decode(base64Url.normalize(token.split('.')[1]))),
      );
      final uid = claims['sub'];
      if (uid is! String || !RegExp(r'^[a-f0-9-]{36}$').hasMatch(uid)) return;
      final topic = 'realtime:mg:$uid';
      final uri = Uri.parse(api.projectUrl).replace(
        scheme: 'wss',
        path: '/realtime/v1/websocket',
        queryParameters: {'apikey': api.publishableKey, 'vsn': '1.0.0'},
      );
      _timeout = Timer(const Duration(seconds: 20), retry);
      final socket = await WebSocket.connect(uri.toString());
      if (generation != _generation) {
        await socket.close();
        return;
      }
      _socket = socket;
      int ref = 0;
      void send(String channel, String event, Map payload) {
        socket.add(
          jsonEncode({
            'topic': channel,
            'event': event,
            'payload': payload,
            'ref': (++ref).toString(),
          }),
        );
      }

      socket.listen(
        (raw) {
          if (generation != _generation || raw is! String) return;
          try {
            final frame = jsonDecode(raw) as Map;
            if (frame['event'] == 'phx_reply' && frame['ref'] == '$ref') {
              if (frame['payload']['status'] != 'ok') {
                retry();
                return;
              }
              _timeout?.cancel();
              if (ref == 1) {
                _failures = 0;
                _emit('resume');
                _heartbeat = Timer.periodic(const Duration(seconds: 25), (_) {
                  if (socket.readyState != WebSocket.open) {
                    retry();
                    return;
                  }
                  send('phoenix', 'heartbeat', {});
                  _timeout = Timer(const Duration(seconds: 15), retry);
                });
              }
            } else if (['phx_error', 'phx_close'].contains(frame['event'])) {
              retry();
            } else {
              final scope = scopeOf(frame, topic);
              if (scope != null) _emit(scope);
            }
          } catch (_) {
            retry();
          }
        },
        onDone: retry,
        onError: (_) => retry(),
        cancelOnError: true,
      );
      send(topic, 'phx_join', {
        'config': {
          'private': true,
          'broadcast': {'ack': false, 'self': false},
          'presence': {'enabled': false},
          'postgres_changes': [],
        },
        'access_token': token,
      });
      final seconds =
          (claims['exp'] as int) -
          DateTime.now().millisecondsSinceEpoch ~/ 1000;
      _renew = Timer(Duration(seconds: (seconds - 40).clamp(15, 3600)), start);
    } catch (_) {
      retry();
    }
  }
}

mixin LiveScreen<T extends StatefulWidget> on State<T> {
  StreamSubscription<Set<String>>? _updates;
  void watchChanges(ApiClient api, Set<String> scopes, VoidCallback refresh) {
    _updates = LiveUpdates.forApi(api)?.events.listen((batch) {
      if (mounted &&
          ModalRoute.of(context)?.isCurrent == true &&
          (batch.contains('resume') || batch.any(scopes.contains))) {
        refresh();
      }
    });
  }

  @override
  void dispose() {
    _updates?.cancel();
    super.dispose();
  }
}
