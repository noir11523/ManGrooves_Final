import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';

import '../core/api_client.dart';
import '../core/live_updates.dart';
import '../shared/list_filters.dart';
import 'cluster_health_map.dart';
import 'report_detail_screen.dart';

class ClusterTimelineScreen extends StatefulWidget {
  const ClusterTimelineScreen({
    super.key,
    required this.api,
    required this.clusterId,
    this.initialTab = 0,
  });
  final ApiClient api;
  final int clusterId, initialTab;
  @override
  State<ClusterTimelineScreen> createState() => _ClusterTimelineScreenState();
}

class _ClusterTimelineScreenState extends State<ClusterTimelineScreen>
    with LiveScreen<ClusterTimelineScreen> {
  Map<String, dynamic>? _data;
  String? _error;
  @override
  void initState() {
    super.initState();
    watchChanges(widget.api, {'reports', 'clusters'}, () {
      _load(background: true);
    });
    _load();
  }

  Future<void> _load({bool background = false}) async {
    try {
      final data = await widget.api.cluster(widget.clusterId);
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
              : 'Could not load timeline.',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final cluster = _data?['cluster'] as Map? ?? {};
    final entries =
        (_data?['timeline'] as List? ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList()
          ..sort(
            (a, b) =>
                '${a['submitted_at']}'.compareTo('${b['submitted_at']}') != 0
                ? '${a['submitted_at']}'.compareTo('${b['submitted_at']}')
                : (a['id'] as num).compareTo(b['id'] as num),
          );
    final counts = entries
        .where((e) => e['observed_alive_count'] != null)
        .toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Mangrove timeline')),
      body: _data == null
          ? Center(
              child: _error == null
                  ? const CircularProgressIndicator()
                  : TextButton(onPressed: _load, child: Text('$_error Retry')),
            )
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  Text(
                    '${cluster['name'] ?? 'Mangrove site'}',
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 12),
                  for (final section
                      in widget.initialTab == 1 ? [1, 0] : [0, 1]) ...[
                    Text(
                      section == 0 ? 'Condition history' : 'Growth Timeline',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 12),
                    if (section == 0) ...[
                      if (entries.isNotEmpty)
                        VisitChart(entries: entries, growth: false)
                      else
                        const Text('No verified visits yet.'),
                    ] else ...[
                      const Text('Living mangroves'),
                      const SizedBox(height: 8),
                      if (counts.isNotEmpty)
                        VisitChart(entries: counts, growth: true)
                      else
                        const Text('No counts recorded yet.'),
                    ],
                    const SizedBox(height: 24),
                  ],
                  Text(
                    'Visit history (${entries.length})',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 12),
                  if (entries.isEmpty) const Text('No verified visits yet.'),
                  for (final entry in entries.reversed)
                    Card(
                      margin: const EdgeInsets.only(bottom: 16),
                      child: Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${entry['submitted_at']}'
                                  .split(RegExp('[ T]'))
                                  .first,
                            ),
                            const SizedBox(height: 8),
                            Text(
                              '${entry['health']}',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.bold,
                                color: ClusterHealthMap.healthColor(
                                  '${entry['health']}',
                                ),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              '${entry['species_name'] ?? 'Species not confirmed'}',
                            ),
                            const SizedBox(height: 12),
                            if (entry['observed_alive_count'] != null) ...[
                              Text(
                                '${entry['observed_alive_count']} living mangrove${entry['observed_alive_count'] == 1 ? '' : 's'}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ] else
                              const Text('Count not recorded'),
                            if (entry['expert_feedback'] != null)
                              Padding(
                                padding: const EdgeInsets.only(top: 12),
                                child: Text('${entry['expert_feedback']}'),
                              ),
                            if (entry['can_view_details'] == true)
                              TextButton(
                                onPressed: () => Navigator.push(
                                  context,
                                  MaterialPageRoute<void>(
                                    builder: (_) => ReportDetailScreen(
                                      api: widget.api,
                                      reportId: int.parse('${entry['id']}'),
                                    ),
                                  ),
                                ),
                                child: Text(
                                  'View ${entry['report_code'] ?? 'report'}',
                                ),
                              )
                            else
                              const Padding(
                                padding: EdgeInsets.only(top: 12),
                                child: Text('Community observation'),
                              ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
    );
  }
}

class VisitChart extends StatelessWidget {
  const VisitChart({super.key, required this.entries, required this.growth});
  final List<Map<String, dynamic>> entries;
  final bool growth;
  @override
  Widget build(BuildContext context) {
    const levels = {'At Risk': 0.0, 'Stressed': 1.0, 'Healthy': 2.0};
    final spots = <FlSpot>[
      for (int i = 0; i < entries.length; i++)
        growth
            ? FlSpot(
                i.toDouble(),
                (entries[i]['observed_alive_count'] as num).toDouble(),
              )
            : levels.containsKey(entries[i]['health'])
            ? FlSpot(i.toDouble(), levels[entries[i]['health']]!)
            : FlSpot.nullSpot,
    ];
    return Semantics(
      label: growth
          ? 'Living mangroves by visit. Values are listed below.'
          : 'Condition by visit. Results are listed below.',
      child: SizedBox(
        height: 245,
        child: LineChart(
          LineChartData(
            minY: growth ? 0 : -.25,
            maxY: growth ? null : 2.25,
            minX: 0,
            maxX: entries.length == 1 ? 1 : (entries.length - 1).toDouble(),
            titlesData: FlTitlesData(
              topTitles: const AxisTitles(
                sideTitles: SideTitles(showTitles: false),
              ),
              rightTitles: const AxisTitles(
                sideTitles: SideTitles(showTitles: false),
              ),
              bottomTitles: AxisTitles(
                sideTitles: SideTitles(
                  showTitles: true,
                  interval: entries.length > 5
                      ? (entries.length / 4).ceilToDouble()
                      : 1,
                  reservedSize: 32,
                  getTitlesWidget: (value, meta) {
                    final i = value.round();
                    if (i < 0 || i >= entries.length) {
                      return const SizedBox.shrink();
                    }
                    return SideTitleWidget(
                      meta: meta,
                      child: Text(
                        '${entries[i]['submitted_at']}'
                            .split(RegExp('[ T]'))
                            .first
                            .substring(5),
                        style: const TextStyle(fontSize: 10),
                      ),
                    );
                  },
                ),
              ),
              leftTitles: AxisTitles(
                sideTitles: SideTitles(
                  showTitles: true,
                  reservedSize: growth ? 42 : 65,
                  interval: growth ? null : 1,
                  getTitlesWidget: (value, meta) => Text(
                    growth
                        ? value.toInt().toString()
                        : {
                                0.0: 'At Risk',
                                1.0: 'Stressed',
                                2.0: 'Healthy',
                              }[value] ??
                              '',
                    style: const TextStyle(fontSize: 11),
                  ),
                ),
              ),
            ),
            lineTouchData: LineTouchData(
              touchTooltipData: LineTouchTooltipData(
                getTooltipItems: (points) => points
                    .map(
                      (p) => LineTooltipItem(
                        growth
                            ? '${p.y.toInt()} living mangrove${p.y == 1 ? '' : 's'}'
                            : {0: 'At Risk', 1: 'Stressed', 2: 'Healthy'}[p.y
                                      .toInt()] ??
                                  'Not sure',
                        const TextStyle(color: Colors.white),
                      ),
                    )
                    .toList(),
              ),
            ),
            lineBarsData: [
              LineChartBarData(
                spots: spots,
                isCurved: false,
                isStepLineChart: !growth,
                color: Theme.of(context).colorScheme.primary,
                barWidth: 3,
                dotData: const FlDotData(show: true),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class ClustersScreen extends StatefulWidget {
  const ClustersScreen({super.key, required this.api, this.initialTab = 0});
  final ApiClient api;
  final int initialTab;
  @override
  State<ClustersScreen> createState() => _ClustersScreenState();
}

class _ClustersScreenState extends State<ClustersScreen>
    with LiveScreen<ClustersScreen> {
  List<Map<String, dynamic>>? _items;
  String? _error;
  String _query = '', _health = '';
  int _generation = 0;
  @override
  void initState() {
    super.initState();
    watchChanges(widget.api, {'reports', 'clusters'}, () {
      _load(background: true);
    });
    _load();
  }

  Future<void> _load({bool background = false}) async {
    final generation = ++_generation;
    try {
      final result = await widget.api.clusters(query: _query, health: _health);
      if (mounted && generation == _generation) {
        setState(() {
          _items = (result['clusters'] as List)
              .map((item) => Map<String, dynamic>.from(item as Map))
              .toList();
          _error = null;
        });
      }
    } catch (error) {
      if (mounted && generation == _generation) {
        if (background && _items != null) return;
        setState(
          () => _error = error is ApiException
              ? error.message
              : 'Could not load clusters.',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text('Mangrove timeline')),
    body: RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ListFilters(
            hint: 'Cluster name, code, or barangay',
            filterLabel: 'Condition',
            options: const {
              '': 'All conditions',
              'Healthy': 'Healthy',
              'Stressed': 'Stressed',
              'At Risk': 'At Risk',
              'Unknown': 'Unknown',
            },
            onApply: (query, health) {
              _query = query;
              _health = health;
              _load();
            },
          ),
          if (_items != null) Text('${_items!.length} results'),
          const SizedBox(height: 12),
          if (_error != null)
            TextButton(onPressed: _load, child: Text('$_error Retry')),
          if (_items == null && _error == null)
            const Center(child: CircularProgressIndicator()),
          if (_items?.isEmpty == true) const Text('No clusters found.'),
          for (final item in _items ?? <Map<String, dynamic>>[])
            Card(
              child: ListTile(
                title: Text('${item['name']}'),
                subtitle: Text(
                  '${item['latest_health']} · ${item['verified_count']} visits',
                ),
                leading: Icon(
                  Icons.eco,
                  color: ClusterHealthMap.healthColor(
                    '${item['latest_health']}',
                  ),
                ),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => ClusterTimelineScreen(
                      api: widget.api,
                      clusterId: int.parse('${item['id']}'),
                      initialTab: widget.initialTab,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    ),
  );
}
