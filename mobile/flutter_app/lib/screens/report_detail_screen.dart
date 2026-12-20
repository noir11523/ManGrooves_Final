import '../shared/condition_score.dart';
import '../shared/species_names.dart';
import 'follow_up_screen.dart';

import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/live_updates.dart';
import '../core/display_text.dart';
import '../shared/retry_view.dart';
import 'validation_history_screen.dart';
import 'cluster_timeline_screen.dart';

class ReportDetailScreen extends StatefulWidget {
  const ReportDetailScreen({
    super.key,
    required this.api,
    required this.reportId,
    this.manageFollowUp = false,
  });
  final ApiClient api;
  final int reportId;
  final bool manageFollowUp;

  @override
  State<ReportDetailScreen> createState() => _ReportDetailScreenState();
}

class _ReportDetailScreenState extends State<ReportDetailScreen>
    with LiveScreen<ReportDetailScreen> {
  Map<String, dynamic>? _report;
  String? _error;
  bool _savingFollowUp = false;

  @override
  void initState() {
    super.initState();
    watchChanges(widget.api, {'reports'}, () {
      if (!_savingFollowUp) _load(background: true);
    });
    _load();
  }

  Future<void> _load({bool background = false}) async {
    try {
      final response = await widget.api.report(widget.reportId);
      _error = null;
      _report = Map<String, dynamic>.from(response['report'] as Map);
    } catch (error) {
      if (background && _report != null) return;
      _error = error is ApiException ? error.message : 'Unable to load report.';
    }
    if (mounted) setState(() {});
  }

  Future<void> _editFollowUp() async {
    final note = TextEditingController(
      text: _report?['expert_feedback']?.toString() ?? '',
    );
    bool needed = _report?['needs_follow_up'] == true;
    final saved = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, update) => AlertDialog(
          title: const Text('Follow-up request'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CheckboxListTile(
                  controlAffinity: ListTileControlAffinity.leading,
                  contentPadding: EdgeInsets.zero,
                  value: needed,
                  onChanged: (v) => update(() => needed = v ?? false),
                  title: const Text('Needs follow-up'),
                ),
                TextField(
                  controller: note,
                  maxLength: 5000,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Feedback',
                    hintText: 'Add your findings and instructions for the next visit.',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
    if (saved == true && mounted) {
      setState(() => _savingFollowUp = true);
      try {
        await widget.api.reviewReport({
          'report_id': widget.reportId,
          'action': 'followup',
          'needs_follow_up': needed,
          'expert_feedback': note.text,
        });
        await _load();
      } catch (error) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                error is ApiException
                    ? error.message
                    : 'Could not save the follow-up request.',
              ),
            ),
          );
        }
      } finally {
        if (mounted) setState(() => _savingFollowUp = false);
      }
    }
    // The dialog route may still be animating while its text field unmounts.
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(_report?['report_code']?.toString() ?? 'Report details'),
    ),
    body: _report == null
        ? Center(
            child: _error == null
                ? const CircularProgressIndicator()
                : RetryView(message: _error!, onRetry: _load),
          )
        : _content(context),
  );

  Widget _content(BuildContext context) {
    final observations = ((_report!['ordered_observations'] ?? _report!['observations']) as List? ?? const [])
        .map((item) => Map<String, dynamic>.from(item as Map))
        .toList();
    final photo = _report!['photo_url']?.toString();
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
      children: [
        if (photo != null)
          ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: AspectRatio(
              aspectRatio: 4 / 3,
              child: Image.network(
                widget.api.resolve(photo).toString(),
                headers: widget.api.imageHeaders,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => const ColoredBox(
                  color: Color(0xFFE7ECE5),
                  child: Center(
                    child: Icon(Icons.broken_image_outlined, size: 44),
                  ),
                ),
              ),
            ),
          ),
        if (_report!['closeup_photo_url'] != null) ...[
          const SizedBox(height: 12),
          const Text(
            'Close-up',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
          ),
          Image.network(
            widget.api.resolve('${_report!['closeup_photo_url']}').toString(),
            headers: widget.api.imageHeaders,
            height: 220,
            fit: BoxFit.contain,
            errorBuilder: (_, _, _) => const Text('Photo unavailable.'),
          ),
        ],
        for (final path in _report!['extra_photo_urls'] as List? ?? [])
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Image.network(
              widget.api.resolve('$path').toString(),
              headers: widget.api.imageHeaders,
              height: 220,
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) => const Text('Photo unavailable.'),
            ),
          ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            _Pill(reportStatusLabel(_report!)),
            _Pill(
              _report!['final_health']?.toString() ??
                  _report!['suggested_health']?.toString() ??
                  'Unknown',
            ),
          ],
        ),
        const SizedBox(height: 18),
        _InfoCard(
          title: 'Visit details',
          rows: {
            'Barangay': _report!['barangay_name'],
            'Cluster': _report!['cluster_name'] ?? 'New site',
            'Sitio': _report!['sitio_name'],
            'Coordinates': '${_report!['latitude']}, ${_report!['longitude']}',
            'Living mangroves':
                _report!['observed_alive_count'] ?? 'Unable to count',
            if (_report!['status'] == 'verified' &&
                _report!['expert_id'] == null)
              'Verification': 'Automatically verified as Healthy',
          },
        ),
        const SizedBox(height: 12),
        SpeciesNames(_report!),
        if (_report!['ordered_observations'] == null) _InfoCard(
          title: 'Species features',
          rows: {
            'Root type':
                (_report!['display_root_type'] ?? _report!['root_type']),
            'Leaf shape':
                (_report!['display_leaf_shape'] ?? _report!['leaf_shape']),
            'Bark texture':
                (_report!['display_bark_texture'] ?? _report!['bark_texture']),
            for (final trait in (_report!['trait_observations'] as List? ?? []))
              '${trait['name']}': trait['label'],
          },
        ),
        const SizedBox(height: 18),
        Text(
          'Observations',
          style: Theme.of(context).textTheme.titleLarge
              ?.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 8),
        ConditionScore(_report!),
        ...observations.map((criterion) {
          final options = (criterion['options'] as List? ?? const [])
              .map((item) => Map<String, dynamic>.from(item as Map))
              .map(
                (item) =>
                    '${item['label']}${criterion['score_group'] == 'health' ? ' (${item['points'] == null ? 'Not scored' : '${item['points']}/2'})' : ''}',
              )
              .join(', ');
          return Card(
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 10,
              ),
              leading: const Icon(Icons.check_circle_outline),
              title: Text(
                criterion['name']?.toString() ?? '',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  options,
                  style: const TextStyle(fontSize: 15, height: 1.5),
                ),
              ),
            ),
          );
        }),
        if (_report!['cluster_id'] != null)
          for (final mode in [0])
            TextButton.icon(
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute<void>(
                  builder: (_) => ClusterTimelineScreen(
                    api: widget.api,
                    clusterId: int.parse('${_report!['cluster_id']}'),
                    initialTab: mode,
                  ),
                ),
              ),
              icon: const Icon(Icons.timeline),
              label: Text('Mangrove timeline'),
            ),
        if (_report!['needs_follow_up'] == true ||
            _report!['follow_up_state'] != null)
          _InfoCard(
            title: 'Follow-up',
            rows: {'Status': _report!['follow_up_state'] ?? 'Follow-up needed'},
          ),
        if (_report!['can_follow_up'] == true)
          FilledButton.icon(
            onPressed: () async {
              await startFollowUp(context, widget.api, _report!);
              await _load();
            },
            icon: const Icon(Icons.add_a_photo_outlined),
            label: const Text('Submit follow-up'),
          ),
        if (widget.manageFollowUp && _report!['status'] == 'verified')
          OutlinedButton(
            onPressed: _savingFollowUp ? null : _editFollowUp,
            child: Text(_savingFollowUp ? 'Saving…' : 'Edit follow-up request'),
          ),
        if ((_report!['observation_history'] as List? ?? []).length > 1)
          Card(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'Observation history',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
                  ),
                ),
                for (final visit in _report!['observation_history'] as List)
                  ListTile(
                    title: Text(
                      '${visit['report_code']} · ${visit['visit_label']}',
                    ),
                    subtitle: Text(
                      '${visit['submitted_at']}\n${visit['health']} · ${statusLabel(visit['status'])}${visit['follow_up_state'] == null ? '' : '\n${visit['follow_up_state']}'}',
                    ),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: visit['id'] == widget.reportId
                        ? null
                        : () => Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => ReportDetailScreen(
                                api: widget.api,
                                reportId: visit['id'] as int,
                              ),
                            ),
                          ),
                  ),
              ],
            ),
          ),
        ValidationHistoryCard(report: _report!),
        if ((_report!['expert_feedback']?.toString().trim().isNotEmpty ??
            false)) ...[
          const SizedBox(height: 12),
          _InfoCard(
            title: 'Feedback',
            rows: {'Feedback': _report!['expert_feedback']},
          ),
        ],
      ],
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill(this.label);
  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
    decoration: BoxDecoration(
      color: Theme.of(context).colorScheme.primaryContainer,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
  );
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({required this.title, required this.rows});
  final String title;
  final Map<String, dynamic> rows;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: Theme.of(context).textTheme.titleMedium
                ?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          ...rows.entries
              .where((entry) => entry.value != null)
              .map(
                (entry) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(
                        width: 125,
                        child: Text(
                          entry.key,
                          style: const TextStyle(color: Colors.black54),
                        ),
                      ),
                      Expanded(child: Text(entry.value.toString())),
                    ],
                  ),
                ),
              ),
        ],
      ),
    ),
  );
}
