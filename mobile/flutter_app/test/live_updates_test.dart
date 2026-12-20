import 'package:flutter_test/flutter_test.dart';
import 'package:mangrooves_mobile/core/live_updates.dart';

void main() {
  test(
    'only known changes on the joined topic invalidate authenticated reads',
    () {
      const topic = 'realtime:mg:current';
      final frame = {
        'topic': topic,
        'event': 'broadcast',
        'payload': {
          'event': 'invalidate',
          'payload': {'scope': 'reports'},
        },
      };
      expect(LiveUpdates.scopeOf(frame, topic), 'reports');
      expect(LiveUpdates.scopeOf(frame, 'realtime:mg:other'), isNull);
      expect(LiveUpdates.scopeOf({...frame, 'payload': null}, topic), isNull);
      expect(
        LiveUpdates.scopeOf({...frame, 'event': 'phx_reply'}, topic),
        isNull,
      );
    },
  );
}
