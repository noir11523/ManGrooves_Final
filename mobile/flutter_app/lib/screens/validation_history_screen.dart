import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/live_updates.dart';
import '../core/display_text.dart';
import '../shared/list_filters.dart';
import 'report_detail_screen.dart';

class ValidationHistoryScreen extends StatefulWidget {
  const ValidationHistoryScreen({
    super.key,
    required this.api,
    this.embedded = false,
    this.active = true,
  });
  final bool embedded;
  final bool active;
  final ApiClient api;
  @override
  State<ValidationHistoryScreen> createState() =>
      _ValidationHistoryScreenState();
}

class _ValidationHistoryScreenState extends State<ValidationHistoryScreen>
    with LiveScreen<ValidationHistoryScreen> {
  Map<String, dynamic>? _data;
  String? _error;
  bool _loading = false;
  String _query = '', _action = '';
  @override
  void initState() {
    super.initState();
    watchChanges(widget.api, {'reports'}, () {
      if (widget.active) _load(page: (_data?['page'] as num?)?.toInt() ?? 1, background: true);
    });
    if (widget.active) _load();
  }

  @override
  void didUpdateWidget(covariant ValidationHistoryScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _load();
  }

  Future<void> _load({int page = 1, bool background = false}) async {
    if (_loading) return;
    setState(() => _loading = true);
    try {
      final data = await widget.api.validationHistory(
        page: page,
        query: _query,
        action: _action,
      );
      if (mounted) {
        setState(() {
          _data = data;
          _error = null;
        });
      }
    } catch (error) {
      if (background && _data != null) return;
      if (mounted) {
        setState(
          () => _error = error is ApiException
              ? error.message
              : 'Could not load history.',
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = (_data?['items'] as List? ?? []).cast<Map>();
    final page = (_data?['page'] as num?)?.toInt() ?? 1,
        pages = (_data?['pages'] as num?)?.toInt() ?? 1;
    return Scaffold(
      appBar: widget.embedded
          ? null
          : AppBar(title: const Text('Report history')),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ListFilters(
              hint: 'Report number or reviewer',
              filterLabel: 'Decision',
              options: const {
                '': 'All decisions',
                'confirm': 'Confirmed',
                'correct': 'Corrected',
                'reject': 'Rejected',
              },
              busy: _loading,
              onApply: (query, action) {
                _query = query;
                _action = action;
                _load();
              },
            ),
            if (_data != null)
              Text('${_data!["total"] ?? items.length} results'),
            if (_loading) const LinearProgressIndicator(),
            if (_error != null)
              TextButton(
                onPressed: () => _load(page: page),
                child: Text('$_error Retry'),
              ),
            if (!_loading && _error == null && items.isEmpty)
              Text(
                _query.isNotEmpty || _action.isNotEmpty
                    ? 'No reviews match. Try another search or clear the filters.'
                    : 'No reviews yet.',
              ),
            for (final item in items)
              Card(
                margin: const EdgeInsets.only(bottom: 16),
                child: ListTile(
                  title: Text(
                    '${item['report_code']} · ${reviewActionLabel(item['action'])}',
                  ),
                  subtitle: Text(
                    '${item['verifier_name'] ?? item['reviewer'] ?? 'Automatic check'} · ${item['created_at']}\n${statusLabel(item['new_status'] ?? item['status'])} · ${item['new_health'] ?? item['health'] ?? 'Not confirmed'}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  isThreeLine: true,
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => ReportDetailScreen(
                        api: widget.api,
                        reportId: int.parse('${item['report_id']}'),
                      ),
                    ),
                  ),
                ),
              ),
            if (pages > 1)
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  IconButton(
                    tooltip: 'Previous page',
                    onPressed: page > 1 && !_loading
                        ? () => _load(page: page - 1)
                        : null,
                    icon: const Icon(Icons.chevron_left),
                  ),
                  Text('$page / $pages'),
                  IconButton(
                    tooltip: 'Next page',
                    onPressed: page < pages && !_loading
                        ? () => _load(page: page + 1)
                        : null,
                    icon: const Icon(Icons.chevron_right),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class ValidationHistoryCard extends StatelessWidget {
  const ValidationHistoryCard({super.key, required this.report});
  final Map<String, dynamic> report;
  @override
  Widget build(BuildContext context) {
    final history = (report['verification_history'] as List? ?? []).cast<Map>();
    return Card(
      child: ExpansionTile(
        title: const Text('Review activity'),
        initiallyExpanded: true,
        children: [
          if (history.isEmpty)
            ListTile(
              title: Text(
                report['status'] == 'verified' && report['expert_id'] == null
                    ? 'Automatically verified as Healthy'
                    : 'No review yet.',
              ),
              subtitle: report['verified_at'] == null
                  ? null
                  : Text('${report['verified_at']}'),
            ),
          for (final event in history)
            ListTile(
              title: Text(
                '${reviewActionLabel(event['action'])} · ${event['verifier_name'] ?? 'Automatic check'}',
              ),
              subtitle: Text(
                '${event['created_at']}\n${statusLabel(event['previous_status'])} → ${statusLabel(event['new_status'])}\nCondition: ${event['previous_health'] ?? 'Unknown'} → ${event['new_health'] ?? 'Not confirmed'}\nSpecies: ${event['previous_species_name'] ?? 'Unassigned'} → ${event['new_species_name'] ?? 'Unassigned'}${event['comment'] == null ? '' : '\n${event['comment']}'}',
              ),
            ),
        ],
      ),
    );
  }
}
